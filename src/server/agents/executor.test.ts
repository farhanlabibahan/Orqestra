import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { DateTime } from "luxon";
import { db } from "@/server/db";
import { HANDOVER_SPEC } from "@/server/ai/providers/fixtures";
import { dryRunAgentVersion, runAgentVersion } from "./executor";
import { recordAgentRunEvents } from "./run-events";

it("keeps event and domain writes outside the executor", () => {
  const source = readFileSync(new URL("./executor.ts", import.meta.url), "utf8");
  const writes = [...source.matchAll(/\b(?:db|tx)\.(\w+)\.(?:create(?:Many)?|update(?:Many)?|delete(?:Many)?|upsert)\(/g)]
    .map((match) => match[1]);
  expect(new Set(writes)).toEqual(new Set(["agentRun", "agentProposal"]));
  expect(source).not.toMatch(/\b(?:emit|\$executeRaw|\$queryRaw)\b/);
});

const url = process.env.AGENT_TEST_DATABASE_URL;

describe.skipIf(!url)("agent executor with a test database", () => {
  beforeAll(() => {
    vi.stubEnv("DATABASE_URL", url!);
    vi.stubEnv("DEMO_ENABLED", "0");
  });
  afterAll(async () => {
    await db.$disconnect();
    vi.unstubAllEnvs();
  });

  it("previews 10 of 500, rejects unpublished execution, caps writes, deduplicates and pauses", async () => {
    const suffix = crypto.randomUUID();
    const person = await db.user.create({ data: { email: `executor-${suffix}@test.invalid`, name: "Executor fixture" } });
    const dept = await db.department.create({ data: { name: `Executor fixture ${suffix}` } });
    const zone = (await db.orgPolicy.findFirst({ select: { timezone: true } }))?.timezone ?? "Asia/Dhaka";
    const now = new Date();
    const date = new Date(`${DateTime.fromJSDate(now, { zone }).toISODate()}T00:00:00.000Z`);
    const manager = await db.employee.create({ data: { userId: person.id, departmentId: dept.id, startDate: date, title: "Manager" } });
    const leaver = await db.user.create({ data: { email: `leaver-${suffix}@test.invalid`, name: "Leaver fixture" } });
    const employee = await db.employee.create({ data: {
      userId: leaver.id, departmentId: dept.id, startDate: date, title: "Developer", managerId: manager.id,
    } });
    const exit = await db.exitCase.create({ data: { employeeId: employee.id, reasonCode: "resignation", lastWorkingDay: date } });
    await db.exitTask.createMany({ data: Array.from({ length: 500 }, (_, index) => ({
      caseId: exit.id, kind: "HANDOVER", title: `Executor handover ${index}`,
    })) });
    const agent = await db.agentDefinition.create({ data: {
      name: "Executor test agent", authorId: person.id,
      versions: { create: {
        number: 1, request: "Create a handover test agent.", assumptions: [],
        spec: { ...HANDOVER_SPEC, scope: { departmentIds: [dept.id] }, limits: { maxPerRun: 20, maxRemindersPerDay: 12 } },
      } },
    }, include: { versions: true } });
    const versionId = agent.versions[0].id;
    const execute = () => runAgentVersion(versionId, { trigger: "manual", now });
    await expect(execute()).rejects.toThrow("published");
    const { run: preview, sample } = await dryRunAgentVersion(versionId, now);
    expect(preview).toMatchObject({ dryRun: true, matched: 500, overflow: 480 });
    expect(sample).toHaveLength(10);
    expect(await db.agentProposal.count({ where: { versionId } })).toBe(0);
    await db.agentVersion.update({ where: { id: versionId }, data: { publishedAt: now } });
    await db.agentDefinition.update({ where: { id: agent.id }, data: { status: "PUBLISHED" } });
    const first = await execute();
    expect(first).toMatchObject({ matched: 500, created: 12, overflow: 488, status: "SUCCEEDED" });
    await recordAgentRunEvents(null, first);
    expect(await db.event.count({ where: { verb: "agent.run", subjectId: first.id } })).toBe(1);
    expect(await db.event.count({ where: { verb: "agent.proposal.created", meta: { path: ["runId"], equals: first.id } } })).toBe(12);
    const item = await db.agentProposal.findFirstOrThrow({ where: { versionId } });
    await db.agentProposal.update({ where: { id: item.id }, data: { state: "DISMISSED" } });
    await expect(execute()).resolves.toMatchObject({ created: 0 });
    expect(await db.agentProposal.count({ where: { versionId } })).toBe(12);
    await db.agentDefinition.update({ where: { id: agent.id }, data: { status: "PAUSED" } });
    await expect(execute()).rejects.toThrow("published");
  });
});
