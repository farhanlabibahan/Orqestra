import { describe, expect, it } from "vitest";
import { PolicySchema } from "@/lib/policy-schema";

const ok = { timezone: "Asia/Dhaka", workStart: "09:30", graceMinutes: "15", standardHours: "8", weekendDays: ["5", "6"], aiDailyCallCap: "200" };

describe("PolicySchema (FR-M1-07)", () => {
  it("accepts the defaults, coercing form strings to numbers", () => {
    const r = PolicySchema.parse(ok);
    expect(r).toMatchObject({ graceMinutes: 15, standardHours: 8, weekendDays: [5, 6], aiDailyCallCap: 200 });
  });

  it("rejects a bad time zone, start time or out-of-range numbers", () => {
    expect(PolicySchema.safeParse({ ...ok, timezone: "Mars/Base" }).success).toBe(false);
    expect(PolicySchema.safeParse({ ...ok, workStart: "9:30" }).success).toBe(false);
    expect(PolicySchema.safeParse({ ...ok, workStart: "25:00" }).success).toBe(false);
    expect(PolicySchema.safeParse({ ...ok, graceMinutes: "-1" }).success).toBe(false);
    expect(PolicySchema.safeParse({ ...ok, standardHours: "0" }).success).toBe(false);
  });

  it("needs one to three distinct weekend days", () => {
    expect(PolicySchema.safeParse({ ...ok, weekendDays: [] }).success).toBe(false);
    expect(PolicySchema.safeParse({ ...ok, weekendDays: [0, 1, 2, 3] }).success).toBe(false);
    expect(PolicySchema.parse({ ...ok, weekendDays: [6, 5, 5] }).weekendDays).toEqual([5, 6]);
  });
});
