// Signed session cookie (Plan 5.1). Owner: Person A.
// The cookie holds the user id, role, locale, workspace and expiry, signed with
// HMAC-SHA256 using AUTH_SECRET. It is httpOnly and lasts 12 hours.
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getEnv } from "@/env";
import { isRole, type RoleName } from "@/lib/roles";
import { getWorkspace, type Workspace } from "@/server/workspace";

export const SESSION_COOKIE = "orq_session_v2";
const sessionCookie = () => process.env.NODE_ENV === "development" && process.env.ORQESTRA_DEV_LOGIN === "1" ? "orq_dev_session_v2" : SESSION_COOKIE;
export const SESSION_HOURS = 12;

export type SessionPayload = { uid: string; role: RoleName; locale: string; ws: Workspace; exp: number };

const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64url");
const sign = (body: string, secret: string) => createHmac("sha256", secret).update(body).digest("base64url");

export function signSession(p: SessionPayload, secret: string): string {
  const body = b64(JSON.stringify(p));
  return `${body}.${sign(body, secret)}`;
}

/** Returns the payload when the signature is valid and the session has not expired. */
export function verifySession(token: string | undefined, secret: string, now = Date.now()): SessionPayload | null {
  if (!token) return null;
  const [body, sig, extra] = token.split(".");
  if (!body || !sig || extra !== undefined) return null;
  const expected = Buffer.from(sign(body, secret));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionPayload;
    if (!isRole(p.role) || typeof p.uid !== "string" || typeof p.exp !== "number" || p.exp <= now) return null;
    return p;
  } catch {
    return null;
  }
}

export async function startSession(user: { id: string; role: RoleName; locale: string }): Promise<void> {
  const exp = Date.now() + SESSION_HOURS * 3600 * 1000;
  const token = signSession({ uid: user.id, role: user.role, locale: user.locale, ws: getWorkspace(), exp }, getEnv().AUTH_SECRET);
  (await cookies()).set(sessionCookie(), token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(sessionCookie());
}

/** The current session, or null. A session made in the other workspace does not count. */
export async function readSession(): Promise<SessionPayload | null> {
  try {
    const token = (await cookies()).get(sessionCookie())?.value;
    const p = verifySession(token, getEnv().AUTH_SECRET);
    return p && p.ws === getWorkspace() ? p : null;
  } catch {
    return null; // outside a request, or the environment is incomplete
  }
}
