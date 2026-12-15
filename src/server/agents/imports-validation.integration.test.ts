// AUD-010 group 5 (FR-M21-02, FR-M21-03): bad CSV rows are rejected with reasons and a downloadable error file,
// never guessed, and confirming the preview applies only the valid rows. Needs AUD010_TEST_DATABASE_URL.
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { applyImport, previewImport } from "./imports";

const { requireRole } = vi.hoisted(() => ({ requireRole: vi.fn() }));
vi.mock("@/server/guard", () => ({ requireRole }));
vi.mock("server-only", () => ({}));
const url = process.env.AUD010_TEST_DATABASE_URL;
if (url && !new URL(url).pathname.startsWith("/orqestra_aud010_")) throw new Error("AUD-010 requires a dedicated orqestra_aud010_ database");

describe.skipIf(!url)("CSV import validation", () => {
  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", url!);
    vi.stubEnv("STORAGE_DIR", mkdtempSync(path.join(tmpdir(), "aud010-import-")));
    vi.stubEnv("DEMO_ENABLED", "0");
    vi.stubEnv("AUTH_SECRET", "isolated-aud010-import-test-only-secret");
    vi.stubEnv("CRON_SECRET", "isolated-aud010-cron-secret");
    vi.stubEnv("APP_URL", "http://localhost:3000");
    const actor = await db.user.create({ data: { email: `import-admin-${crypto.randomUUID()}@test.invalid`, name: "Import admin", role: "ADMIN" } });
    requireRole.mockResolvedValue({ id: actor.id, role: "ADMIN", locale: "en" });
  });
  afterAll(async () => { await db.$disconnect(); vi.unstubAllEnvs(); });

  it("rejects missing emails and non-ISO or impossible dates, reports each reason, and applies only the valid row", async () => {
    const s = crypto.randomUUID();
    const good = `good-${s}@test.invalid`;
    const csv = [
      "email,name,title,department,manager_email,start_date",
      `${good},Good Person,Developer,,,2026-01-02`,
      ",No Email,Developer,,,2026-01-02",
      `slash-${s}@test.invalid,Slash Date,Developer,,,02/01/2026`,
      `impossible-${s}@test.invalid,Impossible Date,Developer,,,2026-02-30`,
      `short-${s}@test.invalid,Short Date,Developer,,,2026-1-2`,
    ].join("\n");
    const preview = await previewImport("employees", csv);
    expect(preview.counts).toEqual({ create: 1, update: 0, reject: 4 });
    expect(preview.errors).toHaveLength(4);
    expect(preview.errors.map((e) => e.reason)).toEqual(expect.arrayContaining(["Enter a valid email.", "Use a valid start date in YYYY-MM-DD format."]));
    expect(preview.errorCsv).toContain("Use a valid start date in YYYY-MM-DD format.");
    expect(preview.errorCsv).toContain("Enter a valid email.");
    expect(await db.user.count({ where: { email: { contains: s } } })).toBe(0);
    await expect(applyImport(preview.token)).resolves.toMatchObject({ create: 1 });
    const created = await db.user.findMany({ where: { email: { contains: s } } });
    expect(created.map((u) => u.email)).toEqual([good]);
  });

  it("rejects a candidate row with a missing email and keeps the other rows out of the database on preview", async () => {
    const preview = await previewImport("candidates", ["email,name,job_title,stage", ",No Email,Nonexistent role,APPLIED"].join("\n"));
    expect(preview.counts.create).toBe(0);
    expect(preview.counts.reject).toBe(1);
    expect(preview.errors[0].reason).toBe("Enter a valid email.");
  });
});
