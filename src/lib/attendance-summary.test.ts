import { describe, expect, it } from "vitest";
import { isMonth, shiftMonth, summariseMonth } from "@/lib/attendance-summary";

describe("month summary (FR-M3-06)", () => {
  it("counts present, late, absent and leave days and adds up hours", () => {
    const r = summariseMonth([
      { status: "on_time", hours: 8.2 },
      { status: "late", hours: 7.5 },
      { status: "absent", hours: 0 },
      { status: "on_leave", hours: 0 },
      { status: "weekend", hours: 0 },
      { status: "holiday", hours: 0 },
      { status: "upcoming", hours: 0 },
    ]);
    expect(r).toEqual({ presentDays: 2, lateDays: 1, absentDays: 1, leaveDays: 1, hours: 15.7 });
  });

  it("is all zero for an empty month", () => {
    expect(summariseMonth([])).toEqual({ presentDays: 0, lateDays: 0, absentDays: 0, leaveDays: 0, hours: 0 });
  });

  it("moves between months across a year end and validates the format", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(isMonth("2026-12")).toBe(true);
    expect(isMonth("2026-13")).toBe(false);
    expect(isMonth(undefined)).toBe(false);
  });
});
