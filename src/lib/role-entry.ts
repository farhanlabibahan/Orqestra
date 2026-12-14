import type { RoleName } from "./roles";

export const ROLE_ENTRY = {
  SUPER_ADMIN: { href: "/super-admin", label: "Super Admin" },
  ADMIN: { href: "/admin", label: "Admin" },
  EMPLOYEE: { href: "/employee", label: "Employee" },
} as const satisfies Record<RoleName, { href: string; label: string }>;

export function matchesEntry(actual: unknown, expected?: RoleName | null): boolean {
  return expected == null || actual === expected;
}
