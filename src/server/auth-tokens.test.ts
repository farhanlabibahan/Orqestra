import { describe, expect, it } from "vitest";
import { checkToken, hashToken, MIN_PASSWORD, newToken, passwordProblem, TOKEN_HOURS } from "@/server/auth-tokens";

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
