import { describe, expect, it } from "vitest";
import { DEFAULT_POLICY as P } from "@/lib/hr-policy";
import { balance, checkDecision, checkRequest, canSeeReason, daysInYear, DEFAULT_LEAVE_TYPES, isLimited, type RequestCheck } from "@/lib/leave-rules";

const none = new Set<string>();
const base: RequestCheck = {
  range: { start: "2026-12-13", end: "2026-12-14" }, // Sun, Mon
  today: "2026-12-08",
  policy: P,
  holidays: none,
  annualDays: 14,
  approvedThisYear: [],
  others: [],
};

describe("requesting leave (FR-M4-02)", () => {
  it("accepts a normal request and counts working days (Fri and Sat are not counted)", () => {
    expect(checkRequest(base)).toEqual({ error: null, days: 2 });
    expect(checkRequest({ ...base, range: { start: "2026-12-10", end: "2026-12-13" } }).days).toBe(2); // Thu, Sun
  });

  it("refuses a range with no working days", () => {
    expect(checkRequest({ ...base, range: { start: "2026-12-11", end: "2026-12-12" } }).error).toMatch(/no working days/);
  });

  it("refuses when the balance would go negative (refusal 1)", () => {
    const used = [{ start: "2026-03-01", end: "2026-03-04" }]; // Sun-Wed: 4 days
    const r = checkRequest({ ...base, annualDays: 5, approvedThisYear: used });
    expect(r.error).toMatch(/1 day left/);
  });

  it("does not limit unpaid leave", () => {
    expect(isLimited(0)).toBe(false);
    expect(checkRequest({ ...base, annualDays: 0 }).error).toBeNull();
  });

  it("refuses a start more than 7 days in the past but allows exactly 7 (refusal 2)", () => {
    expect(checkRequest({ ...base, range: { start: "2026-11-30", end: "2026-12-01" } }).error).toMatch(/7 days/);
    expect(checkRequest({ ...base, range: { start: "2026-12-01", end: "2026-12-01" } }).error).toBeNull();
  });

  it("refuses an overlap with a pending or approved request, but not a rejected or cancelled one (refusal 3)", () => {
    const o = (state: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED") => [{ range: { start: "2026-12-14", end: "2026-12-16" }, state }];
    expect(checkRequest({ ...base, others: o("PENDING") }).error).toMatch(/already have leave/);
    expect(checkRequest({ ...base, others: o("APPROVED") }).error).toMatch(/already have leave/);
    expect(checkRequest({ ...base, others: o("REJECTED") }).error).toBeNull();
    expect(checkRequest({ ...base, others: o("CANCELLED") }).error).toBeNull();
  });

  it("refuses an end date before the start", () => {
    expect(checkRequest({ ...base, range: { start: "2026-12-14", end: "2026-12-13" } }).error).toMatch(/before/);
  });
});

describe("balance (FR-M4-05)", () => {
  it("is the allowance minus approved working days this year", () => {
    const b = balance(14, [{ start: "2026-12-13", end: "2026-12-17" }], 2026, P, none);
    expect(b).toEqual({ allowance: 14, used: 5, remaining: 9 });
  });

  it("counts only the part of a request inside the year", () => {
    const r = { start: "2026-12-30", end: "2027-01-05" };
    expect(daysInYear(r, 2026, P, none)).toBe(2); // Wed 30, Thu 31
    expect(daysInYear(r, 2027, P, none)).toBe(3); // Sun 3, Mon 4, Tue 5
  });

  it("never goes below zero", () => {
    expect(balance(1, [{ start: "2026-12-13", end: "2026-12-17" }], 2026, P, none).remaining).toBe(0);
  });

  it("ships the plan's default types", () => {
    expect(DEFAULT_LEAVE_TYPES.map((t) => [t.name, t.annualDays])).toEqual([["Annual leave", 14], ["Casual leave", 10], ["Sick leave", 14], ["Unpaid leave", 0]]);
  });
});

describe("deciding leave (FR-M4-04)", () => {
  const req = { requesterUserId: "u-emp", requesterManagerUserId: "u-mgrA", state: "PENDING" as const };
  it("lets the requester's manager and admins decide", () => {
    expect(checkDecision({ ...req, actorUserId: "u-mgrA", actorRole: "MANAGER" })).toBeNull();
    expect(checkDecision({ ...req, actorUserId: "u-admin", actorRole: "ADMIN" })).toBeNull();
    expect(checkDecision({ ...req, actorUserId: "u-owner", actorRole: "OWNER" })).toBeNull();
  });
  it("refuses another manager (manager of A cannot decide for B's report)", () => {
    expect(checkDecision({ ...req, actorUserId: "u-mgrB", actorRole: "MANAGER" })).toMatch(/manager or an admin/);
  });
  it("refuses the requester, even an admin or manager deciding their own", () => {
    expect(checkDecision({ ...req, actorUserId: "u-emp", actorRole: "EMPLOYEE" })).toMatch(/own leave/);
    expect(checkDecision({ ...req, requesterUserId: "u-admin", actorUserId: "u-admin", actorRole: "ADMIN" })).toMatch(/own leave/);
  });
  it("refuses anything but PENDING", () => {
    for (const state of ["APPROVED", "REJECTED", "CANCELLED"] as const)
      expect(checkDecision({ ...req, state, actorUserId: "u-admin", actorRole: "ADMIN" })).toMatch(/already been decided/);
  });
});

describe("leave reason visibility (FR-M4-07)", () => {
  const r = { requesterUserId: "u-emp", requesterManagerUserId: "u-mgrA" };
  it("is visible to the requester, their manager and admins only", () => {
    expect(canSeeReason({ ...r, viewerUserId: "u-emp", viewerRole: "EMPLOYEE" })).toBe(true);
    expect(canSeeReason({ ...r, viewerUserId: "u-mgrA", viewerRole: "MANAGER" })).toBe(true);
    expect(canSeeReason({ ...r, viewerUserId: "u-admin", viewerRole: "ADMIN" })).toBe(true);
    expect(canSeeReason({ ...r, viewerUserId: "u-other", viewerRole: "EMPLOYEE" })).toBe(false);
    expect(canSeeReason({ ...r, viewerUserId: "u-mgrB", viewerRole: "MANAGER" })).toBe(false);
    expect(canSeeReason({ ...r, viewerUserId: "u-rec", viewerRole: "RECRUITER" })).toBe(false);
  });
});
