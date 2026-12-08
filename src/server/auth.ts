// Auth.js entry point (Plan 5.1). Owner: Person A.
// PHASE 0 STUB: no sign-in provider is configured yet, so auth() returns null
// and every guarded action throws Forbidden("signed out"). Phase 1 (A) replaces
// this with NextAuth v5 credentials + bcryptjs and a 12-hour JWT session.
export type AuthSession = { user: { id: string; role: string; locale: string } } | null;

export async function auth(): Promise<AuthSession> {
  return null;
}
