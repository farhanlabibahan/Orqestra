// Issue #17: password re-entry before sensitive department changes.
import { hash } from "bcryptjs";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const stubs = vi.hoisted(() => ({ user: vi.fn(), find: vi.fn() }));
vi.mock("@/server/current-user", () => ({ getSignedInUser: stubs.user }));
vi.mock("@/server/db", () => ({ dbForWorkspace: () => ({ user: { findUnique: stubs.find } }) }));
vi.mock("next/headers", () => ({ headers: vi.fn() }));

import { confirmPassword } from "./confirm-password";

let passwordHash = "";
beforeAll(async () => { passwordHash = await hash("Correct-horse-12", 4); });
beforeEach(() => { stubs.find.mockResolvedValue({ passwordHash }); });

describe("confirmPassword", () => {
  it("accepts the right password and refuses a wrong or missing one", async () => {
    stubs.user.mockResolvedValue({ id: "u1", workspace: "real" });
    expect(await confirmPassword("Correct-horse-12")).toEqual({ ok: true });
    expect(await confirmPassword("nope")).toEqual({ ok: false, error: "That password is not correct." });
    expect(await confirmPassword(undefined)).toEqual({ ok: false, error: "Enter your password to confirm." });
  });

  it("locks out after repeated wrong passwords", async () => {
    stubs.user.mockResolvedValue({ id: "u2", workspace: "real" });
    for (let i = 0; i < 5; i++) await confirmPassword("nope");
    expect(await confirmPassword("Correct-horse-12")).toEqual({ ok: false, error: "Too many attempts. Wait a few minutes and try again." });
  });

  it("needs a signed-in person, and lets single sign-on accounts through", async () => {
    stubs.user.mockResolvedValue(null);
    expect((await confirmPassword("x")).ok).toBe(false);
    stubs.user.mockResolvedValue({ id: "u3", workspace: "real" });
    stubs.find.mockResolvedValue({ passwordHash: null });
    expect(await confirmPassword("")).toEqual({ ok: true });
  });
});
