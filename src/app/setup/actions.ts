"use server";
// Server action behind the /setup form. Owner: Person A.
import { createHash, timingSafeEqual } from "node:crypto";
import { SetupConnectionsSchema } from "@/lib/setup-connections";
import { redirect } from "next/navigation";
import { SetupSchema } from "@/lib/setup-schema";
import { completeSetup, isSetupComplete, SetupError } from "@/server/org/setup";
import { startSession } from "@/server/session";
import { setWorkspace } from "@/server/workspace";

export type SetupState = { error?: string; fieldErrors?: Record<string, string> };

export async function submitSetup(_prev: SetupState, formData: FormData): Promise<SetupState> {
  if (await isSetupComplete()) return { error: "Setup is already complete." };

  const raw = Object.fromEntries(
    [...formData.entries()].filter(([k, v]) => k !== "logo" && typeof v === "string"),
  );
  // Prove possession of the provisioned database connection, without dialing any user-supplied host.
  const supplied = typeof raw.databaseUrl === "string" ? raw.databaseUrl.trim() : "";
  const configured = process.env.DATABASE_URL?.trim();
  const hash = (value: string) => createHash("sha256").update(value).digest();
  if (!configured || !supplied || supplied.length > 4096 || !timingSafeEqual(hash(supplied), hash(configured))) {
    return { error: "Check the connection settings.", fieldErrors: { databaseUrl: "Enter the PostgreSQL connection URL configured on this server." } };
  }
  const connections = SetupConnectionsSchema.safeParse({ aiProvider: raw.aiProvider, aiUrl: raw.aiUrl ?? "", aiModel: raw.aiModel ?? "" });
  if (!connections.success) return { error: "Check the connection settings.", fieldErrors: Object.fromEntries(connections.error.issues.map((i) => [String(i.path[0]), i.message])) };
  const parsed = SetupSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0]);
      fieldErrors[key] ??= issue.message;
    }
    return { error: "Check the highlighted fields.", fieldErrors };
  }

  let logo: { bytes: Uint8Array } | null = null;
  const file = formData.get("logo");
  if (file instanceof File && file.size > 0) {
    logo = { bytes: new Uint8Array(await file.arrayBuffer()) };
  }

  let ownerId: string;
  let adminEmployeeId: string | null;
  setWorkspace("real");
  try {
    ({ ownerId, adminEmployeeId } = await completeSetup(parsed.data, logo, connections.data));
  } catch (e) {
    if (e instanceof SetupError) return { error: e.message };
    throw e;
  }
  await startSession({ id: ownerId, role: "SUPER_ADMIN", locale: "en" });
  // With a second admin, land on their page: that is where the Owner gets their invite link.
  redirect(adminEmployeeId ? `/employees/${adminEmployeeId}?invite=1` : "/dashboard");
}
