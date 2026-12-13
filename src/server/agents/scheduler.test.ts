import { DateTime } from "luxon";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_POLICY } from "@/lib/hr-policy";
import { runScheduledBatch, scheduleIsDue } from "./scheduler";

const schedule = { kind: "schedule", frequency: "weekdays", at: "10:00" } as const;
const at = (time: string) => DateTime.fromISO(time, { zone: DEFAULT_POLICY.timezone });

describe("agent scheduler", () => {
  it("runs at the configured local time, skips the policy weekend and respects the weekly day", () => {
    expect(scheduleIsDue(schedule, at("2026-12-13T09:59"), DEFAULT_POLICY)).toBe(false);
    expect(scheduleIsDue(schedule, at("2026-12-13T10:00"), DEFAULT_POLICY)).toBe(true);
    expect(scheduleIsDue(schedule, at("2026-12-12T11:00"), DEFAULT_POLICY)).toBe(false);
    const weekly = { ...schedule, frequency: "weekly", weekday: 0 } as const;
    expect(scheduleIsDue(weekly, at("2026-12-13T11:00"), DEFAULT_POLICY)).toBe(true);
    expect(scheduleIsDue(weekly, at("2026-12-14T11:00"), DEFAULT_POLICY)).toBe(false);
    expect(scheduleIsDue({ kind: "manual" }, at("2026-12-13T11:00"), DEFAULT_POLICY)).toBe(false);
  });

  it("handles at most 20 versions", async () => {
    const run = vi.fn(async () => {});
    const ids = Array.from({ length: 25 }, (_, index) => String(index));
    expect(await runScheduledBatch(ids, run, 100, () => 0)).toEqual({ ran: 20 });
    expect(run).toHaveBeenCalledTimes(20);
  });

  it("stops before starting another version once the time budget is spent", async () => {
    let time = 0;
    const run = vi.fn(async () => { time += 26_000; });
    expect(await runScheduledBatch(["a", "b", "c"], run, 50_000, () => time)).toEqual({ ran: 2 });
    expect(run.mock.calls).toEqual([["a", 50_000], ["b", 24_000]]);
  });
});
