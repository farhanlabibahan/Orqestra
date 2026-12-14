// Auth entry point (Plan 5.1). Owner: Person A. Frozen interface: auth().
// Returns the signed-in user, or null. Phase 0 uses a signed cookie session
// (see session.ts); credentials are checked in app/session-actions.ts.
import { getSignedInUser } from "@/server/current-user";

export type AuthSession = { user: { id: string; role: string; locale: string } } | null;

export async function auth(): Promise<AuthSession> {
  const user = await getSignedInUser();
  return user ? { user: { id: user.id, role: user.role, locale: user.locale } } : null;
}
