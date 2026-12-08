// Auth entry point (Plan 5.1). Owner: Person A. Frozen interface: auth().
// Returns the signed-in user, or null. Phase 0 uses a signed cookie session
// (see session.ts); credentials are checked in app/session-actions.ts.
import { readSession } from "@/server/session";

export type AuthSession = { user: { id: string; role: string; locale: string } } | null;

export async function auth(): Promise<AuthSession> {
  const s = await readSession();
  return s ? { user: { id: s.uid, role: s.role, locale: s.locale } } : null;
}
