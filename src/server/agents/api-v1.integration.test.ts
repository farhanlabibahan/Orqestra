// AUD-010 group 5: the read-only API, API keys and OpenAPI file, exercised through the real route handlers
// against a disposable PostgreSQL database (FR-M18-01, FR-M18-02, FR-M18-06). Needs AUD010_TEST_DATABASE_URL
// naming a database that starts with orqestra_aud010_; otherwise the suite is skipped.
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { createApiKey, revokeApiKey } from "./api-keys";
import { RESOURCES } from "./read-api";

const { requireRole } = vi.hoisted(() => ({ requireRole: vi.fn() }));
vi.mock("@/server/guard", () => ({ requireRole }));
vi.mock("next/server", () => ({ connection: async () => {} }));

const url = process.env.AUD010_TEST_DATABASE_URL;
if (url && !new URL(url).pathname.startsWith("/orqestra_aud010_")) throw new Error("AUD-010 requires a dedicated orqestra_aud010_ database");

const SECRET_REASON = "private-medical-reason-aud010";
const SECRET_NOTE = "confidential-decision-note-aud010";
const SECRET_META = "secret-event-meta-aud010";

async function get(resource: string, query = "", authorization?: string) {
  const { GET } = await import("@/app/api/v1/[resource]/route");
  const request = new Request(`http://localhost/api/v1/${resource}${query}`, { headers: authorization ? { authorization } : {} });
  return GET(request, { params: Promise.resolve({ resource }) });
}

describe.skipIf(!url)("read-only API v1 and API keys", () => {
  let actorId: string;
  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", url!);
    vi.stubEnv("STORAGE_DIR", mkdtempSync(path.join(tmpdir(), "aud010-api-")));
    vi.stubEnv("DEMO_ENABLED", "0");
    vi.stubEnv("AUTH_SECRET", "isolated-aud010-api-test-only-secret");
    vi.stubEnv("CRON_SECRET", "isolated-aud010-cron-secret");
    vi.stubEnv("APP_URL", "http://localhost:3000");
    const actor = await db.user.create({ data: { email: `api-admin-${crypto.randomUUID()}@test.invalid`, name: "API admin", role: "ADMIN" } });
    actorId = actor.id;
    requireRole.mockResolvedValue({ id: actor.id, role: "ADMIN", locale: "en" });
    const employee = await db.employee.create({ data: { userId: actor.id, title: "Tester", startDate: new Date("2026-01-02") } });
    const type = await db.leaveType.create({ data: { name: `aud010-${crypto.randomUUID()}`, annualDays: 10 } });
    await db.leaveRequest.create({ data: {
      employeeId: employee.id, typeId: type.id, startDate: new Date("2026-02-01"), endDate: new Date("2026-02-02"),
      days: 2, reason: SECRET_REASON, decisionNote: SECRET_NOTE,
    } });
    for (let i = 0; i < 3; i++) await db.event.create({ data: { verb: "aud010.test", subjectType: "Test", subjectId: `s${i}`, actorId, meta: { secret: SECRET_META } } });
  });
  afterAll(async () => {
    await db.$disconnect();
    vi.unstubAllEnvs();
  });

  it("publishes an OpenAPI 3 file that lists every resource with its scope", async () => {
    const { GET } = await import("@/app/api/v1/openapi.json/route");
    const doc = await GET().json();
    expect(doc.openapi).toMatch(/^3\./);
    expect(Object.keys(doc.paths).sort()).toEqual(Object.keys(RESOURCES).map((name) => `/${name}`).sort());
    for (const [name, { scope }] of Object.entries(RESOURCES)) expect(doc.paths[`/${name}`].get["x-required-scope"]).toBe(scope);
  });

  it("shows a new key once and stores only its hash and an eight-character prefix", async () => {
    const value = await createApiKey({ name: "journey key", scopes: ["employees:read"] });
    expect(value).toMatch(/^orq_live_[A-Za-z0-9_-]{32}$/);
    const row = await db.apiKey.findUniqueOrThrow({ where: { keyHash: createHash("sha256").update(value).digest("hex") } });
    expect(row.prefix).toHaveLength(8);
    expect(value.slice("orq_live_".length)).toMatch(new RegExp(`^${row.prefix}`));
    expect(row.createdById).toBe(actorId);
    expect(JSON.stringify(row)).not.toContain(value);
    expect(JSON.stringify(row)).not.toContain(value.slice("orq_live_".length));
  });

  it("refuses to create a key for a caller the guard rejects and stores nothing", async () => {
    const before = await db.apiKey.count();
    requireRole.mockRejectedValueOnce(new Error("No access"));
    await expect(createApiKey({ name: "denied", scopes: ["events:read"] })).rejects.toThrow("No access");
    expect(await db.apiKey.count()).toBe(before);
    await expect(createApiKey({ name: "", scopes: ["events:read"] })).rejects.toThrow();
    await expect(createApiKey({ name: "no scopes", scopes: [] })).rejects.toThrow();
    expect(await db.apiKey.count()).toBe(before);
  });

  it("answers 401 without a valid key, 403 for the wrong scope and 200 for the right scope, then 401 after revocation", async () => {
    const eventsKey = await createApiKey({ name: "events", scopes: ["events:read"] });
    expect((await get("events")).status).toBe(401);
    const missing = await get("events");
    expect(missing.headers.get("www-authenticate")).toBe("Bearer");
    expect((await get("events", "", "Bearer not-a-key")).status).toBe(401);
    expect((await get("events", "", `Bearer orq_live_${"x".repeat(32)}`)).status).toBe(401);
    expect((await get("employees", "", `Bearer ${eventsKey}`)).status).toBe(403);
    const ok = await get("events", "", `Bearer ${eventsKey}`);
    expect(ok.status).toBe(200);
    expect(ok.headers.get("cache-control")).toBe("no-store");
    const row = await db.apiKey.findUniqueOrThrow({ where: { keyHash: createHash("sha256").update(eventsKey).digest("hex") } });
    expect(row.lastUsedAt).not.toBeNull();
    await revokeApiKey(row.id);
    expect((await get("events", "", `Bearer ${eventsKey}`)).status).toBe(401);
  });

  it("returns 404 for an unknown resource and rejects invalid pagination", async () => {
    const key = await createApiKey({ name: "all", scopes: ["employees:read", "leave:read", "hiring:read", "agents:read", "exit:read", "events:read"] });
    const auth = `Bearer ${key}`;
    expect((await get("nothing", "", auth)).status).toBe(404);
    for (const query of ["?limit=0", "?limit=101", "?limit=abc", "?limit=-1", "?cursor=a%20b", "?cursor=%27%3B--"]) {
      expect((await get("events", query, auth)).status, query).toBe(400);
    }
    const { GET: routeGet, ...others } = await import("@/app/api/v1/[resource]/route");
    expect(typeof routeGet).toBe("function");
    expect(Object.keys(others).filter((name) => ["POST", "PUT", "PATCH", "DELETE"].includes(name))).toEqual([]);
  });

  it("pages with a cursor without repeating rows", async () => {
    const key = await createApiKey({ name: "pager", scopes: ["events:read"] });
    const auth = `Bearer ${key}`;
    const first = await (await get("events", "?limit=2", auth)).json();
    expect(first.data).toHaveLength(2);
    expect(typeof first.nextCursor).toBe("string");
    const second = await (await get("events", `?limit=2&cursor=${first.nextCursor}`, auth)).json();
    const firstIds = new Set(first.data.map((row: { id: string }) => row.id));
    expect(second.data.length).toBeGreaterThan(0);
    for (const row of second.data) expect(firstIds.has(row.id)).toBe(false);
  });

  it("never exposes leave reasons, decision notes, event metadata or credentials", async () => {
    const key = await createApiKey({ name: "privacy", scopes: ["employees:read", "leave:read", "events:read", "hiring:read"] });
    const auth = `Bearer ${key}`;
    const leave = await (await get("leave", "?limit=100", auth)).text();
    expect(leave).toContain("2026-02-01");
    expect(leave).not.toContain(SECRET_REASON);
    expect(leave).not.toContain(SECRET_NOTE);
    expect(leave).not.toMatch(/"(reason|decisionNote)"/);
    const events = await (await get("events", "?limit=100", auth)).text();
    expect(events).toContain("aud010.test");
    expect(events).not.toContain(SECRET_META);
    expect(events).not.toMatch(/"meta"/);
    const employees = await (await get("employees", "?limit=100", auth)).text();
    expect(employees).not.toMatch(/passwordHash|authVersion|keyHash/);
    const applications = await (await get("applications", "?limit=100", auth)).text();
    expect(applications).not.toMatch(/"(name|email|phone|notes)"/);
  });
});
