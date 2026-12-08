// Plan 5.2: who may do what. Pure code, no I/O. Owner: Person A.
// The Role enum lives in Prisma; these strings must match it.

export const ROLES = ["OWNER", "ADMIN", "MANAGER", "RECRUITER", "EMPLOYEE"] as const;
export type RoleName = (typeof ROLES)[number];

export const ADMIN_ROLES: readonly RoleName[] = ["OWNER", "ADMIN"];

/** Roles that may open a page in the sidebar. Empty array means any signed-in user. */
export const NAV_ACCESS: Record<string, readonly RoleName[]> = {
  dashboard: [],
  employees: ["OWNER", "ADMIN", "MANAGER"],
  attendance: [],
  leave: [],
  exit: ["OWNER", "ADMIN", "MANAGER", "EMPLOYEE"],
  hiring: ["OWNER", "ADMIN", "RECRUITER", "MANAGER"],
  agents: ["OWNER", "ADMIN"],
  inbox: [],
  reports: ["OWNER", "ADMIN"],
  settings: ["OWNER", "ADMIN"],
};

export function canSee(section: keyof typeof NAV_ACCESS, role: RoleName | undefined): boolean {
  if (!role) return false;
  const allowed = NAV_ACCESS[section];
  return allowed.length === 0 || allowed.includes(role);
}
