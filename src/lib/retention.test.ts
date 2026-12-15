import { describe, expect, it } from "vitest";
import { anonEmail, decideRetention, exitCasesDue, isAnonymisedEmail, retentionCutoff, RETENTION_MONTHS, type RetentionApplication } from "./retention";

const now = new Date("2026-12-09T00:00:00Z");
const app = (o: Partial<RetentionApplication> & { applicationId: string }): RetentionApplication => ({
  candidateId: "c1", candidateEmail: "a@example.com", stage: "REJECTED", stageChangedAt: new Date("2025-01-01T00:00:00Z"), withdrawnAt: null, ...o,
});

describe("retention", () => {
  it("default is 12 months", () => expect(RETENTION_MONTHS).toBe(12));
  it("cutoff subtracts months and clamps the day", () => {
    expect(retentionCutoff(now).toISOString()).toBe("2025-12-09T00:00:00.000Z");
    expect(retentionCutoff(new Date("2026-03-31T00:00:00Z"), 1).toISOString()).toBe("2026-02-28T00:00:00.000Z");
  });
  it("rejected and older than cutoff is due", () => {
    const r = decideRetention([app({ applicationId: "a1" })], now);
    expect(r).toEqual({ considered: 1, due: [{ candidateId: "c1", reason: "retention_expired", applicationIds: ["a1"] }] });
  });
  it("the exact cutoff instant is due, one second later is not", () => {
    expect(decideRetention([app({ applicationId: "a", stageChangedAt: new Date("2025-12-09T00:00:00Z") })], now).due).toHaveLength(1);
    expect(decideRetention([app({ applicationId: "a", stageChangedAt: new Date("2025-12-09T00:00:01Z") })], now).due).toHaveLength(0);
  });
  it("open or hired applications are never due by age", () => {
    for (const stage of ["APPLIED", "SCREEN", "INTERVIEW", "OFFER", "HIRED"]) {
      expect(decideRetention([app({ applicationId: "a", stage })], now).due).toHaveLength(0);
    }
  });
  it("honours the full seven-day grace period even when ordinary retention has expired", () => {
    const dueAt = new Date(now.getTime() - 7 * 86_400_000);
    expect(decideRetention([app({ applicationId: "a", withdrawnAt: new Date(dueAt.getTime() + 1) })], now).due).toEqual([]);
    expect(decideRetention([app({ applicationId: "a", withdrawnAt: dueAt })], now).due[0]?.reason).toBe("consent_withdrawn");
    expect(decideRetention([app({ applicationId: "a", withdrawnAt: new Date(dueAt.getTime() - 1) })], now).due[0]?.reason).toBe("consent_withdrawn");
  });
  it("an open application of the same candidate protects an old rejected one", () => {
    const r = decideRetention([app({ applicationId: "a1" }), app({ applicationId: "a2", stage: "INTERVIEW" })], now);
    expect(r.considered).toBe(2);
    expect(r.due).toEqual([]);
  });
  it("withdrawal on one application anonymises the candidate as a whole", () => {
    const r = decideRetention([app({ applicationId: "a1", stage: "INTERVIEW" }), app({ applicationId: "a2", withdrawnAt: new Date(now.getTime() - 7 * 86_400_000) })], now);
    expect(r.due).toEqual([{ candidateId: "c1", reason: "consent_withdrawn", applicationIds: ["a1", "a2"] }]);
  });
  it("protects all applications while any later withdrawal is still in its grace period", () => {
    expect(decideRetention([app({ applicationId: "a1", withdrawnAt: new Date(now.getTime() - 8 * 86_400_000) }), app({ applicationId: "a2", withdrawnAt: now })], now).due).toEqual([]);
  });
  it("skips candidates that are already anonymised (idempotent)", () => {
    const r = decideRetention([app({ applicationId: "a", candidateEmail: anonEmail("c1") })], now);
    expect(r).toEqual({ considered: 0, due: [] });
  });
  it("detects anonymised emails", () => {
    expect(isAnonymisedEmail("anon-x@anonymised.invalid")).toBe(true);
    expect(isAnonymisedEmail("x@example.com")).toBe(false);
  });
  it("respects a custom period", () => {
    expect(decideRetention([app({ applicationId: "a", stageChangedAt: new Date("2026-10-01T00:00:00Z") })], now, 2).due).toHaveLength(1);
  });
});

describe("exit case retention (FR-M5-07)", () => {
  const now = new Date("2026-12-09T00:00:00Z");
  const c = (id: string, state: string, day: string | null, legacy: string | null = null) => ({ id, state, closedAt: day ? new Date(`${day}T00:00:00Z`) : null, legacyRetentionAnchorAt: legacy ? new Date(`${legacy}T00:00:00Z`) : null });

  it("selects only closed cases older than 12 months", () => {
    const due = exitCasesDue([c("old-done", "DONE", "2025-11-30"), c("recent-done", "DONE", "2026-03-01"), c("old-open", "OPEN", "2025-01-01"), c("edge", "DONE", "2025-12-09"), c("unknown", "DONE", null), c("legacy", "DONE", null, "2025-11-30"), c("newer-closure", "DONE", "2026-01-01", "2024-01-01")], now);
    expect(due).toEqual(["old-done", "legacy"]);
  });

  it("honours another period", () => {
    expect(exitCasesDue([c("a", "DONE", "2026-03-01")], now, 6)).toEqual(["a"]);
  });
});
