import { dbForWorkspace } from "@/server/db";
import { deliverWebhooks } from "@/server/webhooks";

/** Bind only after token validation and role-entry checks; never trust historical events as bindings. */
export async function bindOidcIdentity(input: { userId: string; authVersion: number; email: string; issuer: string; subject: string }): Promise<void> {
  const event = await dbForWorkspace("real").$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ email: string; active: boolean; onboardingPending: boolean; authVersion: number }[]>`
      SELECT email, active, "onboardingPending", "authVersion" FROM "User" WHERE id = ${input.userId} FOR UPDATE`;
    const user = rows[0];
    if (!user || !user.active || user.onboardingPending || user.authVersion !== input.authVersion || user.email.toLowerCase() !== input.email) throw new Error("Account changed during SSO");
    const [bySubject, byUser] = await Promise.all([
      tx.oidcIdentity.findUnique({ where: { issuer_subject: { issuer: input.issuer, subject: input.subject } } }),
      tx.oidcIdentity.findUnique({ where: { userId_issuer: { userId: input.userId, issuer: input.issuer } } }),
    ]);
    if ((bySubject && bySubject.userId !== input.userId) || (byUser && byUser.subject !== input.subject)) throw new Error("SSO identity mismatch");
    if (bySubject) return null;
    await tx.oidcIdentity.create({ data: { issuer: input.issuer, subject: input.subject, userId: input.userId } });
    return tx.event.create({ data: { actorId: input.userId, verb: "user.oidc_linked", subjectType: "User", subjectId: input.userId, meta: { issuer: input.issuer, sub: input.subject } } });
  });
  if (event) void deliverWebhooks(event).catch(() => {});
}
