import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { synchronizeStageAgeAgents } from "./bottlenecks";
import { runAgentVersion } from "./executor";
import { DAY_MS, stageAgeFilters } from "./stage-age";

const url = process.env.AGENT_TEST_DATABASE_URL;
describe.skipIf(!url)("application stage-age findings", () => {
  beforeAll(() => {
    vi.stubEnv("DATABASE_URL", url!);
    vi.stubEnv("DEMO_ENABLED", "0");
  });
  afterAll(async () => {
    await db.$disconnect();
    vi.unstubAllEnvs();
  });

  it("creates findings beyond the threshold only, with stable rules and versioned cutoff changes", async () => {
    const oldest = await db.application.findFirst({
      where: { stage: "INTERVIEW" }, orderBy: { stageChangedAt: "asc" }, select: { stageChangedAt: true },
    });
    const now = new Date((oldest?.stageChangedAt.getTime() ?? Date.now()) - 2 * DAY_MS);
    const cutoff = new Date(now.getTime() - 3 * DAY_MS);
    const suffix = crypto.randomUUID();
    const owner = await db.user.findFirst({ where: { role: "SUPER_ADMIN", active: true }, orderBy: { id: "asc" } }) ??
      await db.user.create({ data: { role: "SUPER_ADMIN", email: `stage-owner-${suffix}@test.invalid`, name: "Stage fixture Owner" } });
    const job = await db.job.create({ data: { title: `Stage finding ${suffix}`, description: "Stage finding fixture", criteria: [] } });
    const item = (name: string, stage: "INTERVIEW" | "HIRED", stageChangedAt: Date) => db.application.create({
      data: { job: { connect: { id: job.id } }, stage, stageChangedAt, candidate: { create: { email: `${name}-${suffix}@test.invalid`, name } } },
    });
    const overdue = await item("overdue", "INTERVIEW", new Date(cutoff.getTime() - 1));
    const boundary = await item("boundary", "INTERVIEW", cutoff);
    const resolved = await item("resolved", "HIRED", new Date(cutoff.getTime() - DAY_MS));
    const id = "system-stage-age-interview";
    await synchronizeStageAgeAgents({ INTERVIEW: 3 });
    const version = await db.agentVersion.findFirstOrThrow({ where: { agentId: id }, orderBy: { number: "desc" } });
    await synchronizeStageAgeAgents({ INTERVIEW: 3 });
    expect((await db.agentVersion.findFirstOrThrow({ where: { agentId: id }, orderBy: { number: "desc" } })).id).toBe(version.id);
    await expect(runAgentVersion(version.id, { trigger: "manual", now })).resolves.toMatchObject({ status: "SUCCEEDED", matched: 1 });
    const fromReport = await db.application.findMany({ where: { jobId: job.id, OR: stageAgeFilters(now, { INTERVIEW: 3 }) }, select: { id: true } });
    const recipients = await db.agentProposal.findMany({ where: {
      versionId: version.id, recipientUserId: owner.id, subjectId: { in: [overdue.id, boundary.id, resolved.id] },
    } });
    expect(fromReport.map(({ id }) => id)).toEqual([overdue.id]);
    expect(recipients.map(({ subjectId }) => subjectId)).toEqual([overdue.id]);
    expect(recipients[0].kind).toBe("finding");
    await synchronizeStageAgeAgents({ INTERVIEW: 4 });
    expect((await db.agentVersion.findFirstOrThrow({ where: { agentId: id }, orderBy: { number: "desc" } })).number).toBe(version.number + 1);
    await synchronizeStageAgeAgents({});
    expect(await db.agentDefinition.findUnique({ where: { id } })).toMatchObject({ status: "RETIRED" });
  });
});
