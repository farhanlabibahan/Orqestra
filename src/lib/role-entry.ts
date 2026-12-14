import type { RoleName } from "./roles";

export const ROLE_ENTRY = {
  SUPER_ADMIN: { href: "/super-admin", label: "Super Admin", signInSide: "left" },
  ADMIN: { href: "/admin", label: "Admin", signInSide: "right" },
  EMPLOYEE: { href: "/employee", label: "Employee", signInSide: "left" },
} as const satisfies Record<RoleName, { href: string; label: string; signInSide: "left" | "right" }>;

export function matchesEntry(actual: unknown, expected?: RoleName | null): boolean {
  return expected == null || actual === expected;
}

/** Returns the CSS theme key for roles that override the default palette. */
export function roleTheme(role?: RoleName | null): "super-admin" | undefined {
  return role === "SUPER_ADMIN" ? "super-admin" : undefined;
}
