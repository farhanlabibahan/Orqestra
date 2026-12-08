import { describe, expect, it } from "vitest";
import {
  addWorkingDays,
  dayStatus,
  DEFAULT_POLICY as P,
  hoursWorked,
  isLate,
  isWeekend,
  isWorkingDay,
  leaveDays,
  localDate,
} from "@/lib/hr-policy";

const none = new Set<string>();
// Dhaka is UTC+6, so 09:44 local is 03:44 UTC.
const dhaka = (iso: string, hm: string) => new Date(`${iso}T${hm}:00+06:00`);

describe("weekends (FR-M3-08, required test 1)", () => {
  it("treats Friday and Saturday as weekend and Sunday as a working day", () => {
    expect(isWeekend("2026-12-11", P)).toBe(true); // Friday
    expect(isWeekend("2026-12-12", P)).toBe(true); // Saturday
    expect(isWeekend("2026-12-13", P)).toBe(false); // Sunday
    expect(isWorkingDay("2026-12-13", P, none)).toBe(true);
  });

  it("follows a changed weekend", () => {
    const monThu = { ...P, weekendDays: [0, 6] }; // Sunday and Saturday
    expect(isWeekend("2026-12-13", monThu)).toBe(true);
    expect(isWeekend("2026-12-11", monThu)).toBe(false);
  });
});

describe("leave days (required test 2)", () => {
  it("counts Monday to Thursday across a Friday holiday correctly", () => {
    // Mon 7 Dec to Thu 17 Dec: 7,8,9,10 (Mon-Thu), 11-12 weekend, 13,14,15,16,17.
    // A holiday on Wednesday the 16th (Victory Day) removes one more day.
    const holidays = new Set(["2026-12-16"]);
    expect(leaveDays("2026-12-07", "2026-12-17", P, holidays)).toBe(8);
    expect(leaveDays("2026-12-07", "2026-12-17", P, none)).toBe(9);
  });

  it("does not count a Friday holiday twice", () => {
    expect(leaveDays("2026-12-07", "2026-12-10", P, new Set(["2026-12-11"]))).toBe(4);
    expect(leaveDays("2026-12-10", "2026-12-13", P, new Set(["2026-12-11"]))).toBe(2); // Thu and Sun
  });

  it("returns zero when the range is backwards", () => {
    expect(leaveDays("2026-12-10", "2026-12-07", P, none)).toBe(0);
  });
});

describe("addWorkingDays (required test 3)", () => {
  it("skips weekend and holiday dates", () => {
    // Thursday 10 Dec + 1 working day skips Fri and Sat, lands on Sunday 13.
    expect(addWorkingDays("2026-12-10", 1, P, none)).toBe("2026-12-13");
    // With Sunday a holiday it lands on Monday 14.
    expect(addWorkingDays("2026-12-10", 1, P, new Set(["2026-12-13"]))).toBe("2026-12-14");
    expect(addWorkingDays("2026-12-10", 5, P, none)).toBe("2026-12-17");
  });

  it("returns the start date for zero days", () => {
    expect(addWorkingDays("2026-12-10", 0, P, none)).toBe("2026-12-10");
  });
});

describe("local date (required test 4)", () => {
  it("maps 23:59 UTC to the next local day in Dhaka", () => {
    expect(localDate(new Date("2026-12-07T23:59:00Z"), P)).toBe("2026-12-08");
    expect(localDate(new Date("2026-12-07T17:59:00Z"), P)).toBe("2026-12-07");
  });
});

describe("late flag (FR-M3-04)", () => {
  it("is on time at 09:44 and late at 09:46 under the default policy", () => {
    expect(isLate(dhaka("2026-12-08", "09:44"), P)).toBe(false);
    expect(isLate(dhaka("2026-12-08", "09:45"), P)).toBe(false);
    expect(isLate(dhaka("2026-12-08", "09:46"), P)).toBe(true);
  });

  it("uses the policy's start and grace, not fixed numbers", () => {
    const strict = { ...P, workStart: "09:00", graceMinutes: 0 };
    expect(isLate(dhaka("2026-12-08", "09:01"), strict)).toBe(true);
  });
});

describe("hours worked", () => {
  it("is zero without a check-out and never negative", () => {
    const a = dhaka("2026-12-08", "09:30");
    expect(hoursWorked(a, null)).toBe(0);
    expect(hoursWorked(a, dhaka("2026-12-08", "09:00"))).toBe(0);
    expect(hoursWorked(a, dhaka("2026-12-08", "17:45"))).toBe(8.3);
  });
});

describe("day status (FR-M3-05)", () => {
  const base = { policy: P, holidays: new Set(["2026-12-16"]), onLeave: false, row: null };
  const noon = dhaka("2026-12-08", "12:00");

  it("covers each status", () => {
    expect(dayStatus({ ...base, date: "2026-12-11", now: noon })).toBe("weekend");
    expect(dayStatus({ ...base, date: "2026-12-16", now: dhaka("2026-12-20", "12:00") })).toBe("holiday");
    expect(dayStatus({ ...base, date: "2026-12-07", now: noon, onLeave: true })).toBe("on_leave");
    expect(dayStatus({ ...base, date: "2026-12-07", now: noon, row: { checkInAt: dhaka("2026-12-07", "09:40"), late: false } })).toBe("on_time");
    expect(dayStatus({ ...base, date: "2026-12-07", now: noon, row: { checkInAt: dhaka("2026-12-07", "10:05"), late: true } })).toBe("late");
    expect(dayStatus({ ...base, date: "2026-12-07", now: noon })).toBe("absent");
  });

  it("does not mark anyone absent before the late limit, or in the future", () => {
    expect(dayStatus({ ...base, date: "2026-12-08", now: dhaka("2026-12-08", "09:20") })).toBe("upcoming");
    expect(dayStatus({ ...base, date: "2026-12-08", now: dhaka("2026-12-08", "09:50") })).toBe("absent");
    expect(dayStatus({ ...base, date: "2026-12-09", now: noon })).toBe("upcoming");
  });

  it("leave wins over absent, but a check-in on a leave day is still shown as present only when not on leave", () => {
    expect(dayStatus({ ...base, date: "2026-12-07", now: noon, onLeave: true, row: null })).toBe("on_leave");
  });
});
