import type { RoleName } from "./roles";

export const ROLE_ENTRY = {
  SUPER_ADMIN: { href: "/super-admin", label: "Super Admin", description: "Manage company access, agents, and platform settings." },
  ADMIN: { href: "/admin", label: "Admin", description: "Manage people, attendance, and hiring." },
  EMPLOYEE: { href: "/employee", label: "Employee", description: "Check in, request leave, and see your tasks." },
} as const satisfies Record<RoleName, { href: string; label: string; description: string }>;

export function matchesEntry(actual: unknown, expected?: RoleName | null): boolean {
  return expected == null || actual === expected;
}
