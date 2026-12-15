"use server";

import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { homeForRole, isRole } from "@/lib/roles";
import { databaseUrl } from "@/server/database-config";
import { dbForWorkspace } from "@/server/db";
import { startSession } from "@/server/session";

const accounts = {
  SUPER_ADMIN: "amina.rahman@brightwave.example",
  ADMIN: "rukhsana.parvin@brightwave.example",
  EMPLOYEE: "rafiq.hasan@brightwave.example",
};

export async function devLoginAvailable(requireOrigin = false) {
  if (process.env.NODE_ENV !== "development" || process.env.ORQESTRA_DEV_LOGIN !== "1" || process.env.DEMO_ENABLED !== "0") return false;
  const request = await headers();
  const host = "127.0.0.1:3301";
  if (request.get("host") !== host || request.has("forwarded") || request.has("x-forwarded-for") && request.get("x-forwarded-for") !== "127.0.0.1") return false;
  if (requireOrigin && request.get("origin") !== `http://${host}`) return false;
  const target = databaseUrl();
  if (!target || target !== process.env.DATABASE_URL) return false;
  const url = new URL(target);
  return ["postgresql:", "postgres:"].includes(url.protocol) && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && url.pathname === "/orqestra_dev_login";
}

export async function quickSignIn(form: FormData) {
  if (!(await devLoginAvailable(true))) notFound();
  const role = form.get("role");
  if (!isRole(role)) notFound();
  const user = await dbForWorkspace("real").user.findUnique({
    where: { email: accounts[role], role, active: true, onboardingPending: false },
    select: { id: true, role: true, locale: true, authVersion: true },
  });
  if (!user) notFound();
  await startSession(user);
  redirect(homeForRole(user.role));
}
