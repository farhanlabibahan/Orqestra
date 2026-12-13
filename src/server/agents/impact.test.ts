import { DateTime } from "luxon";
import { expect, it } from "vitest";
import { impactPeriod, median } from "./impact";

it("uses completed local days, validates invalid dates and keeps self-reported data explicit", () => {
  const now = DateTime.fromISO("2026-12-13T09:00:00", { zone: "Asia/Dhaka" });
  const report = impactPeriod({ adminHours: "12.5" }, now);
  expect([report.from.toISODate(), report.until.toISODate(), report.selfReported]).toEqual(["2026-11-13", "2026-12-13", 12.5]);
  expect(() => impactPeriod({ from: "2026-02-31" }, now)).toThrow("completed days");
  expect(() => impactPeriod({ to: "2026-12-13" }, now)).toThrow("completed days");
  expect(() => impactPeriod({ adminHours: "-1" }, now)).toThrow("self-reported hours");
});

it("computes the median even with an unsorted sample and distinguishes an empty sample", () => {
  expect(median([9, 1, 3, 5])).toBe(4);
  expect(median([3, 8, 1])).toBe(3);
  expect(median([])).toBeNull();
});
