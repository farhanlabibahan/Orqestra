import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { addScorecard, addScorecardWith, prismaScoreStore, SCORE_MSG } from "./scorecards";

const { requireRole } = vi.hoisted(() => ({ requireRole: vi.fn() }));
vi.mock("@/server/guard", () => ({ requireRole }));

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("assigned scorecard persistence", () => {
  const actor = { id: `aud003-${crypto.randomUUID()}`, role: "EMPLOYEE" as const };
  const other = { id: `aud003-${crypto.randomUUID()}`, role: "EMPLOYEE" as const };
  let jobId = "", candidateId = "", appId = "", interviewId = "";
  const emit = async () => null;

  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    process.env.DEMO_ENABLED = "0";
    await db.user.createMany({ data: [actor, other].map(({ id }) => ({ id, email: `${id}@test.invalid`, name: "AUD-003 user" })) });
    const job = await db.job.create({ data: { title: "AUD-003 fixture", description: "test", criteria: [{ id: "c1", label: "Skill", must: true }] } });
    jobId = job.id;
    const candidate = await db.candidate.create({ data: { email: `${crypto.randomUUID()}@test.invalid`, name: "AUD-003 fixture" } });
    candidateId = candidate.id;
    const app = await db.application.create({ data: { jobId, candidateId } });
    appId = app.id;
    const iv = await db.interview.create({ data: { applicationId: appId, interviewerIds: [actor.id], scheduledAt: new Date() } });
    interviewId = iv.id;
  });

  afterAll(async () => {
    if (appId) {
      await db.event.deleteMany({ where: { subjectType: "Application", subjectId: appId } });
      await db.scorecard.deleteMany({ where: { applicationId: appId } });
      await db.interview.deleteMany({ where: { applicationId: appId } });
      await db.application.delete({ where: { id: appId } });
    }
    if (candidateId) await db.candidate.delete({ where: { id: candidateId } });
    if (jobId) await db.job.delete({ where: { id: jobId } });
    await db.user.deleteMany({ where: { id: { in: [actor.id, other.id] } } });
    await db.$disconnect();
  });

  it("denies unassigned users and serializes concurrent duplicate submissions", async () => {
    const input = { applicationId: appId, ratings: { c1: 3 }, recommendation: 3 };
    const deps = { store: prismaScoreStore, emit };
    expect(await addScorecardWith(deps, other, input)).toEqual({ ok: false, error: SCORE_MSG.notInterviewer });
    requireRole.mockResolvedValue({ ...other, locale: "en" });
    expect(await addScorecard(input)).toEqual({ ok: false, error: SCORE_MSG.notInterviewer });
    expect(requireRole).toHaveBeenCalledWith("EMPLOYEE", "ADMIN", "SUPER_ADMIN");
    const attempts = await Promise.all([addScorecardWith(deps, actor, input), addScorecardWith(deps, actor, input)]);
    expect(attempts.filter((result) => result.ok)).toHaveLength(1);
    expect(await db.scorecard.count({ where: { applicationId: appId, interviewerId: actor.id } })).toBe(1);
  });

  it("rechecks assignment inside the insert transaction after removal", async () => {
    await db.interview.update({ where: { id: interviewId }, data: { interviewerIds: [] } });
    const result = await prismaScoreStore.create({ applicationId: appId, interviewerId: other.id, ratings: { c1: 3 }, recommendation: 3, notes: null }, other);
    expect(result).toBeNull();
    expect(await db.scorecard.count({ where: { applicationId: appId, interviewerId: other.id } })).toBe(0);
    expect(await addScorecardWith({ store: prismaScoreStore, emit }, actor, { applicationId: appId, ratings: { c1: 3 }, recommendation: 3 })).toEqual({ ok: false, error: SCORE_MSG.notInterviewer });
  });
});
