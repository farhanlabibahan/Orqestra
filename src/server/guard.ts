// Plan 5.3. Every server function begins with requireRole (Plan 3.4 rule 3).
// Owner: Person A. Frozen interface after skeleton-v1.
import type { RoleName } from "@/lib/roles";
import { getSignedInUser } from "@/server/current-user";

export class Forbidden extends Error {
  constructor(message: string) {
    super(message);
    this.name = "Forbidden";
  }
}

export type SessionUser = { id: string; role: RoleName; locale: string };

/** Throws Forbidden when signed out or when the role is not in `roles` (empty = any role). */
export async function requireRole(...roles: RoleName[]): Promise<SessionUser> {
  const user = await getSignedInUser();
  if (!user) throw new Forbidden("signed out");
  const { id, role, locale } = user;
  if (roles.length > 0 && !roles.includes(role)) throw new Forbidden("role");
  return { id, role, locale };
}
