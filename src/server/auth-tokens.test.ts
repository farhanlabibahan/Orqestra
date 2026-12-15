import { beforeEach, describe, expect, it, vi } from "vitest";
import { checkToken, consumeToken, createLoginToken, hashToken, MIN_PASSWORD, newToken, passwordProblem, TOKEN_HOURS } from "@/server/auth-tokens";

const store = vi.hoisted(() => ({
  db: { $transaction: vi.fn(), loginToken: { findUnique: vi.fn(), create: vi.fn() } },
  tx: { user: { update: vi.fn(), updateMany: vi.fn() }, loginToken: { create: vi.fn(), updateMany: vi.fn() }, authSession: { updateMany: vi.fn() } },
  log: vi.fn(),
}));
vi.mock("@/server/db", () => ({ db: store.db }));
vi.mock("@/server/events", () => ({ emit: vi.fn() }));
vi.mock("@/server/platform/logbook", () => ({ recordLogbookEvent: store.log }));
vi.mock("@/env", () => ({ getEnv: () => ({ APP_URL: "https://orqestra.test" }) }));
vi.mock("bcryptjs", () => ({ hash: async () => "hashed-password" }));

beforeEach(() => {
  vi.resetAllMocks();
  store.db.$transaction.mockImplementation(async (fn) => fn(store.tx));
  store.tx.user.updateMany.mockResolvedValue({ count: 1 });
  store.tx.loginToken.updateMany.mockResolvedValue({ count: 1 });
  store.tx.authSession.updateMany.mockResolvedValue({ count: 0 });
});

describe("company activation", () => {
  function stored(kind: "INVITE" | "RESET") {
    store.db.loginToken.findUnique.mockResolvedValue({
      id: "token-id", userId: "user-id", kind, usedAt: null, expiresAt: new Date("2099-01-01"),
    });
  }

  it("rejects password reset for a deactivated or pending user without claiming the token", async () => {
    stored("RESET");
    store.tx.user.updateMany.mockImplementation(async ({ where }) => ({ count: where.active === true && where.onboardingPending === false ? 0 : 1 }));
    await expect(consumeToken("reset-link", "long-enough-password")).resolves.toMatchObject({ ok: false });
    expect(store.tx.loginToken.updateMany).not.toHaveBeenCalled();
  });

  it("never changes an account's activation state when resetting a password", async () => {
    stored("RESET");
    await expect(consumeToken("reset-link", "long-enough-password")).resolves.toEqual({ ok: true });
    expect(store.tx.user.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({ id: "user-id", active: true, onboardingPending: false }), data: { passwordHash: "hashed-password", authVersion: { increment: 1 } },
    });
  });

  it("activates only pending users with a current unclaimed invite", async () => {
    stored("INVITE");
    await expect(consumeToken("invite-link", "long-enough-password")).resolves.toEqual({ ok: true });
    expect(store.tx.user.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({ id: "user-id", active: false, onboardingPending: true }),
      data: { active: true, onboardingPending: false, passwordHash: "hashed-password", authVersion: { increment: 1 } },
    });
    expect(store.tx.loginToken.updateMany).toHaveBeenCalledWith({
      where: { id: "token-id", usedAt: null, expiresAt: { gt: expect.any(Date) } }, data: { usedAt: expect.any(Date) },
    });
    expect(store.log).toHaveBeenCalledWith("activation.completed");
  });

  it("rolls back activation if another attempt already claimed or invalidated the token", async () => {
    stored("INVITE");
    store.tx.loginToken.updateMany.mockResolvedValue({ count: 0 });
    await expect(consumeToken("invite-link", "long-enough-password")).resolves.toMatchObject({ ok: false });
    expect(store.log).toHaveBeenCalledWith("activation.failed");
  });

  it("blocks a previously issued invite when the attached employee has exited", async () => {
    stored("INVITE");
    store.tx.user.updateMany.mockImplementation(async ({ where }) => ({ count: where.NOT?.employee?.is?.status === "EXITED" ? 0 : 1 }));
    await expect(consumeToken("invite-link", "long-enough-password")).resolves.toMatchObject({ ok: false });
    expect(store.tx.loginToken.updateMany).not.toHaveBeenCalled();
  });

  it("invalidates older links before storing a fresh activation token in the same transaction", async () => {
    const { raw } = await createLoginToken("INVITE", "user-id");
    expect(store.tx.loginToken.updateMany).toHaveBeenCalledWith({
      where: { userId: "user-id", kind: "INVITE", usedAt: null }, data: { usedAt: expect.any(Date) },
    });
    expect(store.tx.loginToken.create).toHaveBeenCalledWith({ data: {
      userId: "user-id", kind: "INVITE", tokenHash: hashToken(raw), expiresAt: expect.any(Date),
    } });
    expect(store.tx.loginToken.updateMany.mock.invocationCallOrder[0]).toBeLessThan(store.tx.loginToken.create.mock.invocationCallOrder[0]);
  });
});

const now = new Date("2026-12-08T10:00:00Z");
const hours = (h: number) => new Date(now.getTime() + h * 3600_000);

describe("login tokens (FR-M1-04)", () => {
  it("makes a 32-byte random token and keeps only its SHA-256", () => {
    const a = newToken();
    const b = newToken();
    expect(Buffer.from(a.raw, "base64url")).toHaveLength(32);
    expect(a.raw).not.toBe(b.raw);
    expect(a.hash).toBe(hashToken(a.raw));
    expect(a.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(a.hash).not.toContain(a.raw);
  });

  it("accepts an unused, unexpired token of the right kind", () => {
    expect(checkToken({ kind: "INVITE", expiresAt: hours(1), usedAt: null }, ["INVITE", "RESET"], now)).toBe("ok");
  });

  it("rejects an expired token", () => {
    expect(checkToken({ kind: "INVITE", expiresAt: hours(-1), usedAt: null }, ["INVITE"], now)).toBe("expired");
  });

  it("rejects a used token", () => {
    expect(checkToken({ kind: "RESET", expiresAt: hours(5), usedAt: hours(-2) }, ["RESET"], now)).toBe("used");
  });

  it("rejects a missing token and a token of another kind", () => {
    expect(checkToken(null, ["INVITE"], now)).toBe("invalid");
    expect(checkToken({ kind: "PORTAL", expiresAt: hours(5), usedAt: null }, ["INVITE", "RESET"], now)).toBe("invalid");
  });

  it("lasts 72 hours for an invite and 2 hours for a reset", () => {
    expect(TOKEN_HOURS.INVITE).toBe(72);
    expect(TOKEN_HOURS.RESET).toBe(2);
  });

  it("requires a long enough password", () => {
    expect(passwordProblem("short")).toMatch(String(MIN_PASSWORD));
    expect(passwordProblem("a".repeat(MIN_PASSWORD))).toBeNull();
  });
});
