// Invite and password-reset tokens (FR-M1-04). Owner: Person A.
// A token is 32 random bytes; only its SHA-256 is stored, so a copy of the database cannot be
// used to sign in. INVITE links last 72 hours, RESET links 2 hours. A token works once.
import { createHash, randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import { getEnv } from "@/env";
import { ROLE_ENTRY } from "@/lib/role-entry";
import { isRole } from "@/lib/roles";
import { db } from "@/server/db";
import { emit } from "@/server/events";
import { recordLogbookEvent } from "@/server/platform/logbook";

export type TokenKind = "INVITE" | "RESET";

export const TOKEN_HOURS: Record<TokenKind, number> = { INVITE: 72, RESET: 2 };
export const MIN_PASSWORD = 12;

export const hashToken = (raw: string) => createHash("sha256").update(raw).digest("hex");

export function newToken(): { raw: string; hash: string } {
  const raw = randomBytes(32).toString("base64url");
  return { raw, hash: hashToken(raw) };
}

export type TokenRow = { kind: string; expiresAt: Date; usedAt: Date | null };
export type TokenCheck = "ok" | "invalid" | "expired" | "used";

/** Pure check of a stored token row: right kind, not used, not expired. */
export function checkToken(row: TokenRow | null, kinds: TokenKind[], now = new Date()): TokenCheck {
  if (!row || !kinds.includes(row.kind as TokenKind)) return "invalid";
  if (row.usedAt) return "used";
  if (row.expiresAt <= now) return "expired";
  return "ok";
}

export function passwordProblem(password: string): string | null {
  return password.length >= MIN_PASSWORD ? null : `Use at least ${MIN_PASSWORD} characters`;
}

const eligibleAccount = (kind: TokenKind, id: string) => ({
  id, active: kind === "RESET", onboardingPending: kind === "INVITE",
  NOT: { employee: { is: { status: "EXITED" as const } } },
});

export class LoginTokenUnavailable extends Error {}

/** Rotates a user's link; only the hashed token is persisted. */
export async function createLoginToken(kind: TokenKind, userId: string): Promise<{ raw: string; link: string }> {
  const t = newToken();
  const link = `${getEnv().APP_URL.replace(/\/$/, "")}/set-password?token=${t.raw}`;
  await db.$transaction(async (tx) => {
    // Write the user first to serialize issue, consume, and revoke for this account.
    const where = eligibleAccount(kind, userId);
    const eligible = await tx.user.updateMany({ where, data: { active: where.active } });
    if (eligible.count !== 1) throw new LoginTokenUnavailable();
    const now = new Date();
    await tx.loginToken.updateMany({ where: { kind, userId, usedAt: null }, data: { usedAt: now } });
    await tx.loginToken.create({
      data: { kind, userId, tokenHash: t.hash, expiresAt: new Date(now.getTime() + TOKEN_HOURS[kind] * 3600_000) },
    });
  });
  return { raw: t.raw, link };
}

/** Looks a raw token up without using it, so the page can say whether the link is still good. */
export async function inspectToken(raw: string): Promise<{ status: TokenCheck; name?: string; kind?: TokenKind }> {
  const row = await db.loginToken.findUnique({ where: { tokenHash: hashToken(raw) } });
  const status = checkToken(row, ["INVITE", "RESET"]);
  if (status !== "ok") return { status };
  if (!row?.userId) return { status: "invalid" };
  const kind = row.kind as TokenKind;
  const user = await db.user.findUnique({ where: eligibleAccount(kind, row.userId), select: { name: true } });
  return user ? { status, name: user.name, kind } : { status: "invalid" };
}

/** Sets the password from a valid token and marks the token used, in one transaction. */
export async function consumeToken(raw: string, password: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const problem = passwordProblem(password);
  if (problem) return { ok: false, error: problem };

  const row = await db.loginToken.findUnique({ where: { tokenHash: hashToken(raw) } });
  const status = checkToken(row, ["INVITE", "RESET"]);
  const invite = row?.kind === "INVITE";
  if (status !== "ok" || !row?.userId) {
    const ref = invite ? await recordLogbookEvent("activation.failed") : null;
    const error = status === "used" ? "This link has already been used." : status === "expired" ? "This link has expired. Ask your admin for a new one." : "This link is not valid.";
    return { ok: false, error: ref ? `${error} Reference: ${ref}` : error };
  }
  const passwordHash = await hash(password, 12);
  const userId = row.userId;
  try {
    await db.$transaction(async (tx) => {
      const changed = await tx.user.updateMany({
        where: eligibleAccount(row.kind as TokenKind, userId),
        data: invite ? { active: true, onboardingPending: false, passwordHash, authVersion: { increment: 1 } } : { passwordHash, authVersion: { increment: 1 } },
      });
      if (changed.count !== 1) throw new LoginTokenUnavailable();
      const now = new Date();
      const claimed = await tx.loginToken.updateMany({
        where: { id: row.id, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now },
      });
      // Throw to roll back the password change if a resend/concurrent use beat this attempt.
      if (claimed.count !== 1) throw new LoginTokenUnavailable();
      await tx.authSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now } });
    });
  } catch (error) {
    if (!invite && !(error instanceof LoginTokenUnavailable)) throw error;
    const ref = invite ? await recordLogbookEvent("activation.failed") : null;
    const message = error instanceof LoginTokenUnavailable ? "This link is no longer valid." : "Activation could not be completed. Try again or contact your admin.";
    return { ok: false, error: ref ? `${message} Reference: ${ref}` : message };
  }
  if (invite) await recordLogbookEvent("activation.completed");
  try {
    await emit(userId, "user.password_reset", "User", userId, { kind: row.kind });
  } catch {
    // The password was committed and the link was consumed; don't report a false failure.
    await recordLogbookEvent("database.operation_failed");
  }
  return { ok: true };
}

/** Resolves the role sign-in entrance for a consumed token, or "/" as fallback. */
export async function tokenEntryHref(raw: string): Promise<string> {
  const row = await db.loginToken.findUnique({ where: { tokenHash: hashToken(raw) }, select: { userId: true } });
  if (!row?.userId) return "/";
  const user = await db.user.findUnique({ where: { id: row.userId }, select: { role: true } });
  return user && isRole(user.role) ? ROLE_ENTRY[user.role].href : "/";
}
