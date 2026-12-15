// AUD-010 group 3 (FR-M8-01..03, FR-M8-06): the two built-in agents run against real rows and notify the right
// manager only about the right records. Needs AUD010_TEST_DATABASE_URL naming an orqestra_aud010_ database.
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DateTime } from "luxon";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { seedAgents } from "../../../prisma/seed/agents";
import { db } from "@/server/db";
import { runAgentVersion } from "./executor";

const url = process.env.AUD010_TEST_DATABASE_URL;
if (url && !new URL(url).pathname.startsWith("/orqestra_aud010_")) throw new Error("AUD-010 requires a dedicated orqestra_aud010_ database");

const DAY = 86_400_000;

describe.skipIf(!url)("built-in agents against real rows", () => {
  beforeAll(() => {
    vi.stubEnv("DATABASE_URL", url!);
    vi.stubEnv("STORAGE_DIR", mkdtempSync(path.join(tmpdir(), "aud010-agents-")));
    vi.stubEnv("DEMO_ENABLED", "0");
  });
  afterAll(async () => { await db.$disconnect(); vi.unstubAllEnvs(); });

  async function latestVersion(agentId: string) {
    return db.agentVersion.findFirstOrThrow({ where: { agentId }, orderBy: { number: "desc" } });
  }
  async function person(label: string, managerId?: string) {
    const user = await db.user.create({ data: { email: `${label}-${crypto.randomUUID()}@test.invalid`, name: `${label} person` } });
    const employee = await db.employee.create({ data: { userId: user.id, title: "Tester", startDate: new Date("2026-01-02"), managerId } });
    return { user, employee };
  }

  it("a new organisation gets the PRD work-policy defaults (FR-M1-07)", async () => {
    const org = await db.organisation.create({ data: { name: `AUD-010 defaults ${crypto.randomUUID()}`, policy: { create: {} } }, include: { policy: true } });
    expect(org.policy).toMatchObject({ timezone: "Asia/Dhaka", workStart: "09:30", graceMinutes: 15, standardHours: 8, aiDailyCallCap: 200 });
    expect([...(org.policy?.weekendDays ?? [])].sort()).toEqual([5, 6]);
  });

  it("seeds both built-ins as published, built-in versions with their PRD triggers (FR-M8-01, FR-M8-06)", async () => {
    await seedAgents();
    await seedAgents();
    const rows = await db.agentDefinition.findMany({ where: { id: { in: ["builtin-late-arrival", "builtin-pending-leave"] } }, include: { versions: true } });
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(row).toMatchObject({ builtin: true, status: "PUBLISHED" });
      expect(row.versions).toHaveLength(1);
    }
    const late = (await latestVersion("builtin-late-arrival")).spec as { trigger: unknown; output: { severity: string }; limits: { maxPerRun: number } };
    expect(late.trigger).toMatchObject({ kind: "schedule", frequency: "weekdays", at: "11:00" });
    expect(late.output.severity).toBe("info");
    expect(late.limits.maxPerRun).toBe(50);
    const chaser = (await latestVersion("builtin-pending-leave")).spec as { trigger: unknown; output: { severity: string } };
    expect(chaser.trigger).toMatchObject({ kind: "schedule", frequency: "weekdays", at: "10:00" });
    expect(chaser.output.severity).toBe("attention");
  });

  it("late-arrival note: only today's late check-ins reach the employee's manager, once (FR-M8-02)", async () => {
    await seedAgents();
    if (!(await db.orgPolicy.findFirst())) await db.organisation.create({ data: { name: "AUD-010 fixture org", policy: { create: {} } } });
    const policy = await db.orgPolicy.findFirstOrThrow();
    const now = new Date();
    const today = DateTime.fromJSDate(now, { zone: policy.timezone }).toISODate()!;
    const yesterday = DateTime.fromJSDate(new Date(now.getTime() - DAY), { zone: policy.timezone }).toISODate()!;
    const manager = await person("manager");
    const late = await person("late", manager.employee.id);
    const onTime = await person("ontime", manager.employee.id);
    const lateYesterday = await person("lateyesterday", manager.employee.id);
    const lateToday = await db.attendance.create({ data: { employeeId: late.employee.id, workDate: new Date(today), checkInAt: now, late: true } });
    const ok = await db.attendance.create({ data: { employeeId: onTime.employee.id, workDate: new Date(today), checkInAt: now, late: false } });
    const old = await db.attendance.create({ data: { employeeId: lateYesterday.employee.id, workDate: new Date(yesterday), checkInAt: now, late: true } });
    const version = await latestVersion("builtin-late-arrival");
    await expect(runAgentVersion(version.id, { trigger: "manual", now })).resolves.toMatchObject({ status: "SUCCEEDED" });
    const proposals = await db.agentProposal.findMany({ where: { versionId: version.id, subjectId: { in: [lateToday.id, ok.id, old.id] } } });
    expect(proposals.map((p) => p.subjectId)).toEqual([lateToday.id]);
    expect(proposals[0]).toMatchObject({ kind: "finding", recipientUserId: manager.user.id });
    expect(String(proposals[0].severity).toLowerCase()).toBe("info");
    expect(proposals[0].title).toContain(late.user.name);
    await runAgentVersion(version.id, { trigger: "manual", now });
    expect(await db.agentProposal.count({ where: { versionId: version.id, subjectId: lateToday.id } })).toBe(1);
  });

  it("pending leave chaser: only PENDING requests older than two days reach the manager (FR-M8-03)", async () => {
    await seedAgents();
    const manager = await person("leavemanager");
    const worker = await person("leaveworker", manager.employee.id);
    const type = await db.leaveType.create({ data: { name: `aud010-chaser-${crypto.randomUUID()}`, annualDays: 10 } });
    const now = new Date();
    const request = (state: "PENDING" | "APPROVED", ageDays: number) => db.leaveRequest.create({ data: {
      employeeId: worker.employee.id, typeId: type.id, startDate: new Date("2026-03-01"), endDate: new Date("2026-03-02"),
      days: 2, state, createdAt: new Date(now.getTime() - ageDays * DAY),
    } });
    const stale = await request("PENDING", 3);
    const fresh = await request("PENDING", 1);
    const decided = await request("APPROVED", 5);
    const version = await latestVersion("builtin-pending-leave");
    await expect(runAgentVersion(version.id, { trigger: "manual", now })).resolves.toMatchObject({ status: "SUCCEEDED" });
    const proposals = await db.agentProposal.findMany({ where: { versionId: version.id, subjectId: { in: [stale.id, fresh.id, decided.id] } } });
    expect(proposals.map((p) => p.subjectId)).toEqual([stale.id]);
    expect(proposals[0]).toMatchObject({ kind: "finding", recipientUserId: manager.user.id });
    expect(String(proposals[0].severity).toLowerCase()).toBe("attention");
  });
});
