// Issue #17: asks the signed-in person to type their password again before a sensitive change
// (adding or deleting a department). Failed attempts count towards the same lockout as sign-in.
// Accounts without a password (single sign-on) are confirmed by their identity provider instead.
import { compare } from "bcryptjs";
import { getSignedInUser } from "@/server/current-user";
import { dbForWorkspace } from "@/server/db";
import { signInThrottle } from "@/server/throttle";

export type PasswordCheck = { ok: true } | { ok: false; error: string };

export async function confirmPassword(password: unknown): Promise<PasswordCheck> {
  const user = await getSignedInUser();
  if (!user) return { ok: false, error: "Sign in again to continue." };
  const key = `confirm:${user.id}`;
  if (signInThrottle.blocked(key)) return { ok: false, error: "Too many attempts. Wait a few minutes and try again." };
  const row = await dbForWorkspace(user.workspace).user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
  if (!row?.passwordHash) return { ok: true };
  if (typeof password !== "string" || !password) return { ok: false, error: "Enter your password to confirm." };
  if (!(await compare(password, row.passwordHash))) {
    signInThrottle.fail(key);
    return { ok: false, error: "That password is not correct." };
  }
  signInThrottle.clear(key);
  return { ok: true };
}
