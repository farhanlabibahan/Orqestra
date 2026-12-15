import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { PrismaClient, User } from "@prisma/client";

const jar = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (name: string) => jar.has(name) ? { value: jar.get(name) } : undefined, set: (name: string, value: string) => jar.set(name, value), delete: (name: string) => jar.delete(name) }) }));
vi.mock("@/server/webhooks", () => ({ deliverWebhooks: vi.fn().mockResolvedValue(undefined) }));
const url = process.env.AUD014_TEST_DATABASE_URL;
const run = url && new URL(url).pathname.startsWith("/orqestra_aud014_") ? describe : describe.skip;

run("AUD-014 disposable database security", () => {
  let db: PrismaClient;
  let storage: string;
  let first: User;
  let other: typeof first;
  const secret = "aud014-test-secret-only-xxxxxxxxxxxx";
  beforeAll(async () => {
    storage = mkdtempSync(path.join(tmpdir(), "orq-aud014-"));
    vi.stubEnv("STORAGE_DIR", storage);
    vi.stubEnv("DATABASE_URL", url!);
    vi.stubEnv("AUTH_SECRET", secret);
    vi.stubEnv("CRON_SECRET", "c".repeat(32));
    vi.stubEnv("APP_URL", "http://127.0.0.1:3199");
    const { dbForWorkspace } = await import("@/server/db");
    db = dbForWorkspace("real");
    first = await db.user.create({ data: { email: `aud014-first-${Date.now()}@example.test`, name: "First" } });
    other = await db.user.create({ data: { email: `aud014-other-${Date.now()}@example.test`, name: "Other" } });
  });
  afterAll(async () => { await db?.$disconnect(); if (storage) rmSync(storage, { recursive: true, force: true }); vi.unstubAllEnvs(); });

  it("stores only a hash, preserves expiry on locale change, and revokes only the logged-out session", async () => {
    const s = await import("@/server/session");
    await s.startSession(first);
    const copied = jar.get(s.SESSION_COOKIE)!;
    const payload = s.verifySession(copied, secret)!;
    const row = await db.authSession.findUnique({ where: { tokenHash: createHash("sha256").update(payload.sid).digest("hex") } });
    expect(row?.userId).toBe(first.id);
    expect(row?.tokenHash).not.toContain(payload.sid);
    await s.updateSessionLocale("bn");
    expect(s.verifySession(jar.get(s.SESSION_COOKIE), secret)).toMatchObject({ sid: payload.sid, exp: payload.exp, locale: "bn" });
    await s.startSession(first);
    const second = jar.get(s.SESSION_COOKIE)!;
    jar.set(s.SESSION_COOKIE, copied);
    await s.endSession();
    jar.set(s.SESSION_COOKIE, copied);
    expect(await s.readSession()).toBeNull();
    jar.set(s.SESSION_COOKIE, second);
    expect((await s.readSession())?.uid).toBe(first.id);
    await db.user.update({ where: { id: first.id }, data: { authVersion: { increment: 1 } } });
    expect(await s.readSession()).toBeNull();
    await expect(s.issueSession(first, "real", secret, db)).rejects.toThrow("Account changed during sign-in");
  });

  it("pins issuer and subject to the verified account and rejects changed or concurrent identities", async () => {
    const { bindOidcIdentity } = await import("@/server/oidc-identity");
    const current = await db.user.findUniqueOrThrow({ where: { id: first.id } });
    const identity = { userId: first.id, authVersion: current.authVersion, email: first.email, issuer: "https://issuer.example.test", subject: `subject-${first.id}` };
    await bindOidcIdentity(identity);
    await bindOidcIdentity(identity);
    expect(await db.oidcIdentity.count({ where: { userId: first.id } })).toBe(1);
    await expect(bindOidcIdentity({ ...identity, subject: "different" })).rejects.toThrow("identity mismatch");
    await expect(bindOidcIdentity({ ...identity, userId: other.id, authVersion: other.authVersion, email: other.email })).rejects.toThrow("identity mismatch");
    await expect(bindOidcIdentity({ ...identity, email: other.email })).rejects.toThrow("Account changed");
    const attempts = await Promise.allSettled(["one", "two"].map((subject) => bindOidcIdentity({ userId: other.id, authVersion: other.authVersion, email: other.email, issuer: `https://${other.id}.example.test`, subject })));
    expect(attempts.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(attempts.filter((x) => x.status === "rejected")).toHaveLength(1);
  });
});
