// C-14: interviews, load and calendar files. No database.
import { describe, expect, it, vi } from "vitest";

vi.mock("@/server/events", () => ({ emit: vi.fn(async () => ({})), EVENT_VERBS: [] }));

import { dhakaLocalToUtc, icsFor, INTERVIEW_MSG, loadFrom, scheduleInterviewWith, type InterviewStore } from "./interviews";

const now = new Date("2026-12-11T04:00:00Z"); // 10:00 in Dhaka

function world(stage = "SCREEN") {
  const rows: { applicationId: string; scheduledAt: Date; interviewerIds: string[]; mode: string }[] = [];
  const store: InterviewStore = {
    application: async (id) => (id === "a1" ? { id, stage } : null),
    eligible: async (ids) => ids.filter((i) => i.startsWith("ok")),
    create: async (i) => {
      rows.push(i);
      return { id: `iv${rows.length}` };
    },
  };
  return { rows, deps: { store, emit: vi.fn(async () => null), now: () => now } };
}

describe("dhakaLocalToUtc", () => {
  it("turns Dhaka wall time into UTC", () => {
    expect(dhakaLocalToUtc("2026-12-20T10:30")?.toISOString()).toBe("2026-12-20T04:30:00.000Z");
    expect(dhakaLocalToUtc("2026-12-21T03:00")?.toISOString()).toBe("2026-12-20T21:00:00.000Z");
  });
  it("refuses bad input", () => {
    expect(dhakaLocalToUtc("2026-02-30T10:00")).toBeNull();
    expect(dhakaLocalToUtc("tomorrow")).toBeNull();
  });
});

describe("scheduleInterviewWith", () => {
  it("stores UTC and emits", async () => {
    const { rows, deps } = world();
    const r = await scheduleInterviewWith(deps, { id: "rec1" }, { applicationId: "a1", when: "2026-12-14T15:00", interviewerIds: ["ok1", "ok2", "ok1"], mode: "video" });
    expect(r.ok).toBe(true);
    expect(rows[0].scheduledAt.toISOString()).toBe("2026-12-14T09:00:00.000Z");
    expect(rows[0].interviewerIds).toEqual(["ok1", "ok2"]);
    expect(deps.emit).toHaveBeenCalledWith("rec1", "interview.scheduled", "Application", "a1", { interviewId: "iv1", at: "2026-12-14T09:00:00.000Z" });
  });
  it("refuses past times, no interviewers, ineligible people and closed applications", async () => {
    const { rows, deps } = world();
    const base = { applicationId: "a1", when: "2026-12-14T15:00", interviewerIds: ["ok1"], mode: "video" as const };
    expect(await scheduleInterviewWith(deps, { id: "r" }, { ...base, when: "2026-12-11T09:59" })).toEqual({ ok: false, error: INTERVIEW_MSG.past });
    expect(await scheduleInterviewWith(deps, { id: "r" }, { ...base, when: "2028-01-01T10:00" })).toEqual({ ok: false, error: INTERVIEW_MSG.far });
    expect(await scheduleInterviewWith(deps, { id: "r" }, { ...base, interviewerIds: [] })).toEqual({ ok: false, error: INTERVIEW_MSG.who });
    expect(await scheduleInterviewWith(deps, { id: "r" }, { ...base, interviewerIds: ["ok1", "ok2", "ok3", "ok4", "ok5", "ok6"] })).toEqual({ ok: false, error: INTERVIEW_MSG.tooMany });
    expect(await scheduleInterviewWith(deps, { id: "r" }, { ...base, interviewerIds: ["ok1", "employee9"] })).toEqual({ ok: false, error: INTERVIEW_MSG.badWho });
    expect(await scheduleInterviewWith(deps, { id: "r" }, { ...base, applicationId: "zz" })).toEqual({ ok: false, error: INTERVIEW_MSG.notFound });
    expect(rows).toHaveLength(0);
    const closed = world("REJECTED");
    expect(await scheduleInterviewWith(closed.deps, { id: "r" }, base)).toEqual({ ok: false, error: INTERVIEW_MSG.closed });
  });
});

describe("loadFrom", () => {
  it("counts interviews per interviewer in the next 14 days only", () => {
    const at = (h: number) => new Date(now.getTime() + h * 3_600_000);
    const load = loadFrom(
      [
        { scheduledAt: at(2), interviewerIds: ["a", "b"] },
        { scheduledAt: at(48), interviewerIds: ["a"] },
        { scheduledAt: at(14 * 24 - 1), interviewerIds: ["b", "b"] },
        { scheduledAt: at(14 * 24), interviewerIds: ["a"] }, // just outside
        { scheduledAt: at(-1), interviewerIds: ["a"] }, // past
      ],
      now,
    );
    expect(load).toEqual({ a: 2, b: 2 });
  });
});

describe("icsFor", () => {
  it("writes one UTC event with escaped text, CRLF lines and folding", () => {
    const ics = icsFor({
      id: "iv1", scheduledAt: new Date("2026-12-14T09:00:00Z"), mode: "video", candidateName: "Nusrat Jahan, Jr.", jobTitle: "Support Lead; Dhaka",
      organiser: "Brightwave Studio", attendee: { name: "Tanvir Ahmed", email: "tanvir@example.com" }, now,
      appUrl: "https://hr.example.com/hiring/applications/a1",
    });
    expect(ics).toMatch(/\r\n /); // the long summary is folded
    expect(ics).toContain("DTSTART:20261214T090000Z\r\n");
    expect(ics).toContain("DTEND:20261214T100000Z\r\n");
    expect(ics.replace(/\r\n /g, "")).toContain("SUMMARY:Interview: Nusrat Jahan\\, Jr. for Support Lead\\; Dhaka");
    expect(ics).toContain("UID:interview-iv1@orqestra");
    expect(ics).toContain("mailto:tanvir@example.com");
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    for (const line of ics.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
});
