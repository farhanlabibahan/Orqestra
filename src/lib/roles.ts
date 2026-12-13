// Plan 5.2: who may do what. Pure code, no I/O. Owner: Person A.
// The Role enum lives in Prisma; these strings must match it.
// Two tables: NAV_ACCESS (which sidebar pages a role sees) and PERMISSIONS (which actions
// a role may take). Server functions call requireRole with the roles from PERMISSIONS, so
// this file is the single place that says who can do what.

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
  audit: ["OWNER", "ADMIN"],
};

export function canSee(section: keyof typeof NAV_ACCESS, role: RoleName | undefined): boolean {
  if (!role) return false;
  const allowed = NAV_ACCESS[section];
  return allowed.length === 0 || allowed.includes(role);
}

/** Actions and the roles allowed to take them. Empty array means any signed-in user. */
export const PERMISSIONS = {
  "employees.list_all": ["OWNER", "ADMIN"],
  "employees.list_reports": ["OWNER", "ADMIN", "MANAGER"],
  "employees.manage": ["OWNER", "ADMIN"],
  "users.invite": ["OWNER", "ADMIN"],
  "users.deactivate": ["OWNER", "ADMIN"],
  "users.assign_admin": ["OWNER"],
  "settings.edit": ["OWNER", "ADMIN"],
  "audit.view": ["OWNER", "ADMIN"],
  "attendance.check_in": [],
  "attendance.view_team": ["OWNER", "ADMIN", "MANAGER"],
  "hiring.manage": ["OWNER", "ADMIN", "RECRUITER"],
  "leave.request": [],
  "leave.decide": ["OWNER", "ADMIN", "MANAGER"],
  "leave.view_all": ["OWNER", "ADMIN"],
  "exit.manage": ["OWNER", "ADMIN"],
  "exit.view": ["OWNER", "ADMIN", "MANAGER", "EMPLOYEE"],
  "data.manage": ["OWNER", "ADMIN"],
} as const satisfies Record<string, readonly RoleName[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(permission: Permission, role: RoleName | undefined): boolean {
  if (!role) return false;
  const allowed: readonly RoleName[] = PERMISSIONS[permission];
  return allowed.length === 0 || allowed.includes(role);
}

/** The roles to pass to requireRole(...) for a permission. */
export function rolesFor(permission: Permission): RoleName[] {
  return [...(PERMISSIONS[permission] as readonly RoleName[])];
}

/**
 * Which roles a person in `actor` may give to someone else. The Owner role is never handed
 * out (there is one Owner, created at setup); only the Owner may create an Admin.
 */
export function assignableRoles(actor: RoleName | undefined): RoleName[] {
  if (actor === "OWNER") return ["ADMIN", "MANAGER", "RECRUITER", "EMPLOYEE"];
  if (actor === "ADMIN") return ["MANAGER", "RECRUITER", "EMPLOYEE"];
  return [];
}
