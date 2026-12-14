import { describe, expect, it } from "vitest";
import { matchesEntry, ROLE_ENTRY, roleTheme } from "./role-entry";

describe("role entry helpers", () => {
  it("applies the super-admin theme only for SUPER_ADMIN", () => {
    expect(roleTheme("SUPER_ADMIN")).toBe("super-admin");
    expect(roleTheme("ADMIN")).toBeUndefined();
    expect(roleTheme("EMPLOYEE")).toBeUndefined();
    expect(roleTheme(null)).toBeUndefined();
    expect(roleTheme(undefined)).toBeUndefined();
  });

  it("places sign-in on the left for Super Admin and Employee, and on the right for Admin", () => {
    expect(ROLE_ENTRY.SUPER_ADMIN.signInSide).toBe("left");
    expect(ROLE_ENTRY.ADMIN.signInSide).toBe("right");
    expect(ROLE_ENTRY.EMPLOYEE.signInSide).toBe("left");
  });

  it("matches expected role when provided", () => {
    expect(matchesEntry("SUPER_ADMIN", "SUPER_ADMIN")).toBe(true);
    expect(matchesEntry("EMPLOYEE", "SUPER_ADMIN")).toBe(false);
    expect(matchesEntry("EMPLOYEE", null)).toBe(true);
  });
});
