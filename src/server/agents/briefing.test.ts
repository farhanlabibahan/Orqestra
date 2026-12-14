import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { briefingSunday, sendWeeklyBriefing } from "./briefing";
import { readStageAgeRules, stageAgeFilters } from "./stage-age";

it("opens the briefing window Sunday at 08:00 in the owner's zone", () => {
  const before = new Date("2026-12-20T01:59:00Z");
  const after = new Date("2026-12-20T02:00:00Z");
  expect(briefingSunday(before, "Asia/Dhaka")).toBeNull();
  expect(briefingSunday(after, "Asia/Dhaka")?.toISODate()).toBe("2026-12-20");
  expect(briefingSunday(after, "America/Los_Angeles")).toBeNull();
});

it("uses explicit stage cutoffs and rejects thresholds for a closed stage", () => {
  const now = new Date("2026-12-20T03:00:00Z");
  expect(stageAgeFilters(now, readStageAgeRules('{"APPLIED":3}'))).toEqual([
    { stage: "APPLIED", stageChangedAt: { lt: new Date("2026-12-17T03:00:00Z") } },
  ]);
  expect(() => readStageAgeRules('{"HIRED":3}')).toThrow("open application stages");
});

const url = process.env.AGENT_TEST_DATABASE_URL;
describe.skipIf(!url)("weekly briefing with a test database", () => {
  beforeAll(() => {
    vi.stubEnv("DATABASE_URL", url!);
    vi.stubEnv("DEMO_ENABLED", "0");
    vi.stubEnv("AGENT_STAGE_AGE_DAYS", '{"APPLIED":3}');
  });

  afterAll(async () => {
    await db.$disconnect();
    vi.unstubAllEnvs();
  });

  it("sends once to each Owner after 08:00 on their local Sunday and records the successful send", async () => {
    const east = `briefing-east-${crypto.randomUUID()}@test.invalid`;
    const west = `briefing-west-${crypto.randomUUID()}@test.invalid`;
    const [owner] = await Promise.all([
      db.user.create({ data: { email: east, name: "Eastern Owner", role: "SUPER_ADMIN", timeZone: "Asia/Dhaka" } }),
      db.user.create({ data: { email: west, name: "Western Owner", role: "SUPER_ADMIN", timeZone: "America/Los_Angeles" } }),
    ]);
    const mail = vi.fn(async (_to: string, _subject: string, _message: string) => ({ sent: true }));
    const morning = new Date("2026-12-20T03:00:00Z");
    await sendWeeklyBriefing(morning, mail);
    expect(mail.mock.calls.filter(([to]) => to === east)).toHaveLength(1);
    expect(mail.mock.calls.some(([to]) => to === west)).toBe(false);
    const message = mail.mock.calls.find(([to]) => to === east)?.[2];
    expect(message).toMatch(/Attendance rate:[\s\S]*Late arrivals:[\s\S]*Pending leave requests:[\s\S]*Open exit tasks:[\s\S]*Stuck applications:/);
    await sendWeeklyBriefing(morning, mail);
    expect(mail.mock.calls.filter(([to]) => to === east)).toHaveLength(1);
    await sendWeeklyBriefing(new Date("2026-12-20T17:00:00Z"), mail);
    expect(mail.mock.calls.filter(([to]) => to === west)).toHaveLength(1);
    expect(await db.event.count({ where: { verb: "briefing.sent", subjectId: owner.id } })).toBe(1);
  });
});
