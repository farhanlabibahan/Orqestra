import { describe, expect, it } from "vitest";
import { signSession, verifySession, type SessionPayload } from "@/server/session";
import { demoDatabaseUrl } from "@/server/workspace";

const secret = "s".repeat(32);
const base: SessionPayload = { uid: "u1", role: "SUPER_ADMIN", locale: "en", ws: "real", exp: Date.now() + 60_000, sid: "a".repeat(43), version: 0 };

describe("session cookie", () => {
  it("accepts a token it signed", () => {
    expect(verifySession(signSession(base, secret), secret)?.uid).toBe("u1");
  });

  it("rejects a token signed with another secret", () => {
    expect(verifySession(signSession(base, "x".repeat(32)), secret)).toBeNull();
  });

  it("rejects a token whose body was changed", () => {
    const [body, sig] = signSession(base, secret).split(".");
    const forged = Buffer.from(JSON.stringify({ ...base, role: "ADMIN", uid: "u2" })).toString("base64url");
    expect(forged).not.toBe(body);
    expect(verifySession(`${forged}.${sig}`, secret)).toBeNull();
  });

  it("rejects an expired token", () => {
    const old = signSession({ ...base, exp: Date.now() - 1 }, secret);
    expect(verifySession(old, secret)).toBeNull();
  });

  it("rejects missing or malformed tokens", () => {
    expect(verifySession(undefined, secret)).toBeNull();
    expect(verifySession("abc", secret)).toBeNull();
    expect(verifySession("a.b.c", secret)).toBeNull();
  });
});

describe("demo database URL", () => {
  it("adds _demo to the database name and keeps the rest", () => {
    delete process.env.DEMO_DATABASE_URL;
    expect(demoDatabaseUrl("postgresql://me@localhost:5432/orqestra")).toBe("postgresql://me@localhost:5432/orqestra_demo");
  });
});
