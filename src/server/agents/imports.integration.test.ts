import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { applyImport, previewImport } from "./imports";

const { requireRole, shouldFail } = vi.hoisted(() => ({ requireRole: vi.fn(), shouldFail: vi.fn() }));
vi.mock("@/server/guard", () => ({ requireRole }));
vi.mock("@/server/hr/employees", async (load) => {
  const actual = await load<typeof import("@/server/hr/employees")>();
  return {
    ...actual,
    createEmployeeIn: (...args: Parameters<typeof actual.createEmployeeIn>) => {
      if (shouldFail(args[1].email)) throw new Error("Injected row failure");
      return actual.createEmployeeIn(...args);
    },
  };
});
const url = process.env.AGENT_TEST_DATABASE_URL;

describe.skipIf(!url)("transactional CSV imports", () => {
  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", url!);
    vi.stubEnv("DEMO_ENABLED", "0");
    vi.stubEnv("AUTH_SECRET", "isolated-agent-import-test-only-secret");
    vi.stubEnv("CRON_SECRET", "isolated-test-cron-secret");
    vi.stubEnv("APP_URL", "http://localhost:3000");
    const actor = await db.user.create({ data: { email: `csv-admin-${crypto.randomUUID()}@test.invalid`, name: "CSV admin", role: "ADMIN" } });
    requireRole.mockResolvedValue({ id: actor.id, role: "ADMIN", locale: "en" });
  });
  afterAll(async () => {
    await db.$disconnect();
    vi.unstubAllEnvs();
  });

  const employeeCsv = (...rows: string[]) => ["email,name,title,department,manager_email,start_date", ...rows].join("\n");
  it("rolls back a failed multi-row import, then resolves a forward manager reference on a successful retry", async () => {
    const suffix = crypto.randomUUID();
    const email = `worker-${suffix}@test.invalid`;
    const manager = `manager-${suffix}@test.invalid`;
    const text = employeeCsv(`${email},Worker Person,Developer,,${manager},2026-01-02`, `${manager},Manager Person,Manager,,,2026-01-02`);
    const preview = await previewImport("employees", text);
    const accounts = () => db.user.findMany({ where: { email: { in: [email, manager] } }, include: { employee: true } });
    expect(preview.counts).toEqual({ create: 2, update: 0, reject: 0 });
    expect(await accounts()).toHaveLength(0);
    shouldFail.mockImplementation((target) => target === manager);
    await expect(applyImport(preview.token)).rejects.toThrow("Injected row failure");
    expect(await accounts()).toHaveLength(0);
    shouldFail.mockReturnValue(false);
    await expect(applyImport(preview.token)).resolves.toMatchObject({ create: 2 });
    const created = await accounts();
    expect(created.find((user) => user.email === email)?.employee?.managerId).toBe(created.find((person) => person.email === manager)?.employee?.id);
    await expect(applyImport(preview.token)).rejects.toThrow("changed since the preview");
    const revision = await previewImport("employees", employeeCsv(`${email},Updated Name,Lead,,${manager},2026-01-03`));
    await expect(applyImport(revision.token)).resolves.toMatchObject({ update: 1 });
    expect(created).toHaveLength(2);
    expect(await db.user.findUnique({ where: { email }, include: { employee: true } })).toMatchObject({
      name: "Updated Name", role: "EMPLOYEE", employee: { title: "Lead", startDate: new Date("2026-01-03") },
    });
  });

  it("creates and updates historical candidate stages without duplicate applications or fabricated consent", async () => {
    const suffix = crypto.randomUUID();
    const email = `candidate-${suffix}@test.invalid`;
    const job = await db.job.create({ data: { title: `CSV fixture ${suffix}`, description: "A fixture for confirming CSV import.", criteria: [] } });
    const text = (name: string, stage: string) => `email,name,job_title,stage\n${email},${name},${job.title},${stage}`;
    const first = await previewImport("candidates", text("Candidate Name", "SCREEN"));
    expect(first.counts).toEqual({ create: 1, update: 0, reject: 0 });
    expect(await db.candidate.findUnique({ where: { email } })).toBeNull();
    await applyImport(first.token);
    const second = await previewImport("candidates", text("Updated Applicant", "INTERVIEW"));
    await expect(applyImport(second.token)).resolves.toMatchObject({ update: 1 });
    const result = await db.candidate.findUniqueOrThrow({ where: { email }, include: { applications: { include: { consents: true } } } });
    expect(result.name).toBe("Updated Applicant");
    expect(result.applications).toHaveLength(1);
    expect(result.applications[0]).toMatchObject({ stage: "INTERVIEW", consents: [] });
  });
});

vi.mock("server-only", () => ({}));
