// Invite and password-reset tokens (FR-M1-04). Owner: Person A.
// A token is 32 random bytes; only its SHA-256 is stored, so a copy of the database cannot be
// used to sign in. INVITE links last 72 hours, RESET links 2 hours. A token works once.
import { createHash, randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import { getEnv } from "@/env";
import { db } from "@/server/db";
import { emit } from "@/server/events";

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

/** Creates a token for a user and returns the raw value (shown once) and the link to send. */
export async function createLoginToken(kind: TokenKind, userId: string): Promise<{ raw: string; link: string }> {
  const t = newToken();
  await db.loginToken.create({
    data: { kind, userId, tokenHash: t.hash, expiresAt: new Date(Date.now() + TOKEN_HOURS[kind] * 3600_000) },
  });
  return { raw: t.raw, link: `${getEnv().APP_URL.replace(/\/$/, "")}/set-password?token=${t.raw}` };
}

/** Looks a raw token up without using it, so the page can say whether the link is still good. */
export async function inspectToken(raw: string): Promise<{ status: TokenCheck; name?: string; kind?: TokenKind }> {
  const row = await db.loginToken.findUnique({ where: { tokenHash: hashToken(raw) } });
  const status = checkToken(row, ["INVITE", "RESET"]);
  if (status !== "ok" || !row?.userId) return { status };
  const user = await db.user.findUnique({ where: { id: row.userId }, select: { name: true } });
  return { status, name: user?.name, kind: row.kind as TokenKind };
}

/** Sets the password from a valid token and marks the token used, in one transaction. */
export async function consumeToken(raw: string, password: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const problem = passwordProblem(password);
  if (problem) return { ok: false, error: problem };

  const row = await db.loginToken.findUnique({ where: { tokenHash: hashToken(raw) } });
  const status = checkToken(row, ["INVITE", "RESET"]);
  if (status !== "ok" || !row?.userId) {
    return { ok: false, error: status === "used" ? "This link has already been used." : status === "expired" ? "This link has expired. Ask your admin for a new one." : "This link is not valid." };
  }
  const passwordHash = await hash(password, 12);
  const userId = row.userId;
  await db.$transaction(async (tx) => {
    // Guard against two uses at once: only the call that flips usedAt from null wins.
    const claimed = await tx.loginToken.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
    if (claimed.count !== 1) throw new Error("token already used");
    await tx.user.update({ where: { id: userId }, data: { passwordHash, active: true } });
  });
  await emit(userId, "user.password_reset", "User", userId, { kind: row.kind });
  return { ok: true };
}
