// C-14: stage moves and the board. No database.
import { describe, expect, it, vi } from "vitest";

vi.mock("@/server/events", () => ({ emit: vi.fn(async () => ({})), EVENT_VERBS: ["application.stage_changed"] }));

import { emit } from "@/server/events";
import { allowedMoves, checkMove, daysInStage, emitHiring, groupByStage, moveStageWith, PIPE_MSG, sortCards, sortKeyOf, type BoardCard, type MoveStore } from "./pipeline";
import type { Stage } from "./stages";

function store(stage: Stage) {
  const row = { id: "a1", stage, reason: null as string | null, at: null as Date | null };
  const s: MoveStore = {
    find: async (id) => (id === row.id ? { id: row.id, stage: row.stage } : null),
    update: async (_id, from, to, reason, at) => {
      if (row.stage !== from) return false;
      Object.assign(row, { stage: to, reason, at });
      return true;
    },
  };
  return { row, s };
}

describe("checkMove", () => {
  it("allows one step forward and one step back", () => {
    expect(checkMove("APPLIED", "SCREEN").ok).toBe(true);
    expect(checkMove("INTERVIEW", "SCREEN").ok).toBe(true);
    expect(checkMove("OFFER", "HIRED").ok).toBe(true);
    expect(checkMove("HIRED", "OFFER").ok).toBe(true);
  });
  it("refuses a skipped step", () => {
    expect(checkMove("APPLIED", "INTERVIEW")).toEqual({ ok: false, error: PIPE_MSG.skip });
    expect(checkMove("APPLIED", "HIRED")).toEqual({ ok: false, error: PIPE_MSG.skip });
    expect(checkMove("OFFER", "SCREEN")).toEqual({ ok: false, error: PIPE_MSG.skip });
  });
  it("needs a reason to reject, from any open step", () => {
    for (const from of ["APPLIED", "SCREEN", "INTERVIEW", "OFFER", "HIRED"] as Stage[]) {
      expect(checkMove(from, "REJECTED")).toEqual({ ok: false, error: PIPE_MSG.reason });
      expect(checkMove(from, "REJECTED", "  ")).toEqual({ ok: false, error: PIPE_MSG.reason });
      expect(checkMove(from, "REJECTED", " Role filled ")).toEqual({ ok: true, reason: "Role filled" });
    }
    expect(checkMove("APPLIED", "REJECTED", "x".repeat(501))).toEqual({ ok: false, error: PIPE_MSG.reasonLong });
  });
  it("refuses the same stage, unknown stages and moves out of REJECTED", () => {
    expect(checkMove("SCREEN", "SCREEN")).toEqual({ ok: false, error: PIPE_MSG.same });
    expect(checkMove("SCREEN", "ARCHIVED")).toEqual({ ok: false, error: PIPE_MSG.badStage });
    expect(checkMove("REJECTED", "APPLIED")).toEqual({ ok: false, error: PIPE_MSG.rejected });
  });
  it("offers exactly the allowed moves in the dropdown", () => {
    expect(allowedMoves("APPLIED")).toEqual(["SCREEN", "REJECTED"]);
    expect(allowedMoves("INTERVIEW")).toEqual(["SCREEN", "OFFER", "REJECTED"]);
    expect(allowedMoves("HIRED")).toEqual(["OFFER", "REJECTED"]);
    expect(allowedMoves("REJECTED")).toEqual([]);
    for (const from of ["APPLIED", "SCREEN", "INTERVIEW", "OFFER", "HIRED"] as Stage[]) {
      for (const to of allowedMoves(from)) expect(checkMove(from, to, "Reason given").ok).toBe(true);
    }
  });
});

describe("moveStageWith", () => {
  const at = new Date("2026-12-11T08:00:00Z");
  it("moves, stamps stageChangedAt and emits stage_changed", async () => {
    const { row, s } = store("APPLIED");
    const ev = vi.fn(async () => null);
    expect(await moveStageWith({ store: s, emit: ev, now: () => at }, { id: "u1" }, "a1", "SCREEN")).toEqual({ ok: true, stage: "SCREEN" });
    expect(row).toMatchObject({ stage: "SCREEN", at, reason: null });
    expect(ev).toHaveBeenCalledWith("u1", "application.stage_changed", "Application", "a1", { from: "APPLIED", to: "SCREEN" });
  });
  it("stores the rejection reason", async () => {
    const { row, s } = store("INTERVIEW");
    const ev = vi.fn(async () => null);
    expect((await moveStageWith({ store: s, emit: ev, now: () => at }, { id: "u1" }, "a1", "REJECTED", "Not enough support experience")).ok).toBe(true);
    expect(row.reason).toBe("Not enough support experience");
    expect(ev).toHaveBeenCalledWith("u1", "application.stage_changed", "Application", "a1", { from: "INTERVIEW", to: "REJECTED", reason: "Not enough support experience" });
  });
  it("refuses a skip without touching the row or emitting", async () => {
    const { row, s } = store("APPLIED");
    const ev = vi.fn(async () => null);
    expect(await moveStageWith({ store: s, emit: ev }, { id: "u1" }, "a1", "OFFER")).toEqual({ ok: false, error: PIPE_MSG.skip });
    expect(row.stage).toBe("APPLIED");
    expect(ev).not.toHaveBeenCalled();
  });
  it("reports a lost race and an unknown application", async () => {
    const { s } = store("APPLIED");
    const racing: MoveStore = { ...s, update: async () => false };
    expect(await moveStageWith({ store: racing, emit: async () => null }, { id: "u1" }, "a1", "SCREEN")).toEqual({ ok: false, error: PIPE_MSG.stale });
    expect(await moveStageWith({ store: s, emit: async () => null }, { id: "u1" }, "nope", "SCREEN")).toEqual({ ok: false, error: PIPE_MSG.notFound });
  });
});

describe("emitHiring", () => {
  it("emits known verbs and skips verbs events.ts does not have yet", async () => {
    await emitHiring("u1", "application.stage_changed", "Application", "a1");
    expect(emit).toHaveBeenCalledTimes(1);
    expect(await emitHiring("u1", "scorecard.added", "Application", "a1")).toBeNull();
    expect(emit).toHaveBeenCalledTimes(1);
  });
});

describe("board", () => {
  const now = new Date("2026-12-11T00:00:00Z");
  const card = (id: string, name: string, applied: string, days: number, stage: Stage = "APPLIED", coverage: string | null = null): BoardCard => ({
    id, name, appliedAt: new Date(applied), stage, days, coverage, rejectionReason: null,
  });
  const cards = [card("1", "Rafi", "2026-12-01", 3), card("2", "Anika", "2026-12-05", 9), card("3", "Mitu", "2026-12-03", 9, "SCREEN", "4 of 6 sourced")];

  it("counts whole days in stage", () => {
    expect(daysInStage(new Date("2026-12-08T01:00:00Z"), now)).toBe(2);
    expect(daysInStage(new Date("2026-12-12T00:00:00Z"), now)).toBe(0);
  });
  it("sorts by the recruiter's choice only", () => {
    expect(sortCards(cards, "applied").map((c) => c.id)).toEqual(["2", "3", "1"]);
    expect(sortCards(cards, "name").map((c) => c.name)).toEqual(["Anika", "Mitu", "Rafi"]);
    expect(sortCards(cards, "days").map((c) => c.id)).toEqual(["2", "3", "1"]);
    expect(sortKeyOf("score")).toBe("applied");
    expect(sortKeyOf("days")).toBe("days");
  });
  it("groups into all six columns", () => {
    const g = groupByStage(cards);
    expect(Object.keys(g)).toEqual(["APPLIED", "SCREEN", "INTERVIEW", "OFFER", "HIRED", "REJECTED"]);
    expect(g.APPLIED.map((c) => c.id)).toEqual(["1", "2"]);
    expect(g.SCREEN[0].coverage).toBe("4 of 6 sourced");
  });
});
