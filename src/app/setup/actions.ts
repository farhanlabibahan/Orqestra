"use server";
// Server action behind the /setup form. Owner: Person A.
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
  try {
    ({ ownerId, adminEmployeeId } = await completeSetup(parsed.data, logo));
  } catch (e) {
    if (e instanceof SetupError) return { error: e.message };
    throw e;
  }
  setWorkspace("real");
  await startSession({ id: ownerId, role: "OWNER", locale: "en" });
  // With a second admin, land on their page: that is where the Owner gets their invite link.
  redirect(adminEmployeeId ? `/employees/${adminEmployeeId}?invite=1` : "/dashboard");
}
