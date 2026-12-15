// C-14: scorecards. No database.
import { describe, expect, it, vi } from "vitest";

vi.mock("@/server/events", () => ({ emit: vi.fn(async () => ({})), EVENT_VERBS: [] }));

import { addScorecardWith, checkRatings, redactNotes, SCORE_MSG, type ScoreStore } from "./scorecards";

function world(interviewerIds = ["mgr1"]) {
  const rows: { id: string; applicationId: string; interviewerId: string; notes: string | null; recommendation: number; ratings: Record<string, number> }[] = [];
  const store: ScoreStore = {
    application: async (id) => (id === "a1" ? { id, criterionIds: ["c1", "c2"], interviewerIds } : null),
    hasScorecard: async (a, i) => rows.some((r) => r.applicationId === a && r.interviewerId === i),
    create: async (i) => {
      if (rows.some((r) => r.applicationId === i.applicationId && r.interviewerId === i.interviewerId)) return null;
      const row = { id: `s${rows.length + 1}`, ...i };
      rows.push(row);
      return { id: row.id };
    },
  };
  return { rows, deps: { store, emit: vi.fn(async () => null) } };
}
const good = { applicationId: "a1", ratings: { c1: 3, c2: "4" }, recommendation: 3, notes: "Clear answers on escalation." };

describe("checkRatings", () => {
  it("needs every criterion rated 1 to 4 and drops unknown ones", () => {
    expect(checkRatings(["c1", "c2"], { c1: 1, c2: 4, x: 2 })).toEqual({ ok: true, ratings: { c1: 1, c2: 4 } });
    expect(checkRatings(["c1", "c2"], { c1: 1 })).toEqual({ ok: false, error: SCORE_MSG.missing });
    expect(checkRatings(["c1"], { c1: 5 })).toEqual({ ok: false, error: SCORE_MSG.rating });
    expect(checkRatings(["c1"], { c1: 0 })).toEqual({ ok: false, error: SCORE_MSG.rating });
    expect(checkRatings(["c1"], { c1: 2.5 })).toEqual({ ok: false, error: SCORE_MSG.rating });
  });
});

describe("addScorecardWith", () => {
  it("stores one scorecard with its author", async () => {
    const { rows, deps } = world();
    const r = await addScorecardWith(deps, { id: "mgr1", role: "EMPLOYEE" }, good);
    expect(r).toEqual({ ok: true, id: "s1" });
    expect(rows[0]).toMatchObject({ interviewerId: "mgr1", ratings: { c1: 3, c2: 4 }, recommendation: 3 });
    expect(deps.emit).toHaveBeenCalledWith("mgr1", "scorecard.added", "Application", "a1", { scorecardId: "s1" });
  });
  it("refuses a second scorecard by the same interviewer", async () => {
    const { rows, deps } = world();
    await addScorecardWith(deps, { id: "mgr1", role: "EMPLOYEE" }, good);
    expect(await addScorecardWith(deps, { id: "mgr1", role: "EMPLOYEE" }, good)).toEqual({ ok: false, error: SCORE_MSG.duplicate });
    expect(rows).toHaveLength(1);
    // A different interviewer can still add theirs.
    expect((await addScorecardWith(deps, { id: "rec1", role: "ADMIN" }, good)).ok).toBe(true);
  });
  it("refuses a duplicate that slips past the first check (race)", async () => {
    const { deps } = world();
    await addScorecardWith(deps, { id: "mgr1", role: "EMPLOYEE" }, good);
    const racing = { ...deps, store: { ...deps.store, hasScorecard: async () => false } };
    expect(await addScorecardWith(racing, { id: "mgr1", role: "EMPLOYEE" }, good)).toEqual({ ok: false, error: SCORE_MSG.duplicate });
  });
  it("lets only the hiring team or an interviewer on the application score", async () => {
    const { deps } = world();
    expect(await addScorecardWith(deps, { id: "mgr2", role: "EMPLOYEE" }, good)).toEqual({ ok: false, error: SCORE_MSG.notInterviewer });
    expect((await addScorecardWith(deps, { id: "own1", role: "SUPER_ADMIN" }, good)).ok).toBe(true);
    expect(await addScorecardWith(deps, { id: "mgr2", role: "EMPLOYEE" }, { ...good, applicationId: "missing" })).toEqual({ ok: false, error: SCORE_MSG.notInterviewer });
  });
  it("checks the recommendation and the application", async () => {
    const { deps } = world();
    expect(await addScorecardWith(deps, { id: "mgr1", role: "EMPLOYEE" }, { ...good, recommendation: 7 })).toEqual({ ok: false, error: SCORE_MSG.recommendation });
    expect(await addScorecardWith(deps, { id: "mgr1", role: "EMPLOYEE" }, { ...good, applicationId: "zz" })).toEqual({ ok: false, error: SCORE_MSG.notInterviewer });
    expect(await addScorecardWith(deps, { id: "hr1", role: "ADMIN" }, { ...good, applicationId: "zz" })).toEqual({ ok: false, error: SCORE_MSG.notFound });
    expect(await addScorecardWith(deps, { id: "mgr1", role: "EMPLOYEE" }, { ...good, notes: "x".repeat(4001) })).toEqual({ ok: false, error: SCORE_MSG.notes });
  });
});

describe("redactNotes", () => {
  const cards = [
    { id: "s1", interviewerId: "mgr1", notes: "Sensitive" },
    { id: "s2", interviewerId: "mgr2", notes: "Also sensitive" },
  ];
  it("shows notes to the hiring team", () => {
    expect(redactNotes(cards, { id: "rec1", role: "ADMIN" }).map((c) => c.notes)).toEqual(["Sensitive", "Also sensitive"]);
  });
  it("shows a manager only their own notes", () => {
    expect(redactNotes(cards, { id: "mgr1", role: "EMPLOYEE" }).map((c) => c.notes)).toEqual(["Sensitive", null]);
  });
});
