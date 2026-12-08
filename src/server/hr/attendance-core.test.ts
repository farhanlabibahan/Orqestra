import { describe, expect, it } from "vitest";
import { DEFAULT_POLICY as P } from "@/lib/hr-policy";
import { AttendanceError, memoryStore, performCheckIn, performCheckOut } from "@/server/hr/attendance-core";

const at = (iso: string, hm: string) => new Date(`${iso}T${hm}:00+06:00`); // Dhaka time

describe("check-in (FR-M3-01 to -04)", () => {
  it("rejects a Friday with a clear message", async () => {
    const s = memoryStore(P);
    await expect(performCheckIn(s, "e1", at("2026-12-11", "09:40"))).rejects.toThrow(/weekend/);
    await expect(performCheckIn(s, "e1", at("2026-12-11", "09:40"))).rejects.toBeInstanceOf(AttendanceError);
    expect(s.rows).toHaveLength(0);
  });

  it("rejects a seeded holiday with a clear message", async () => {
    const s = memoryStore(P, new Set(["2026-12-16"]));
    await expect(performCheckIn(s, "e1", at("2026-12-16", "09:40"))).rejects.toThrow(/holiday/);
  });

  it("stores the late flag: 09:44 on time, 09:46 late", async () => {
    const s = memoryStore(P);
    expect((await performCheckIn(s, "a", at("2026-12-08", "09:44"))).row.late).toBe(false);
    expect((await performCheckIn(s, "b", at("2026-12-08", "09:46"))).row.late).toBe(true);
  });

  it("creates one row for a double check-in and returns the first one (FR-M3-02)", async () => {
    const s = memoryStore(P);
    const first = await performCheckIn(s, "e1", at("2026-12-08", "09:20"));
    const second = await performCheckIn(s, "e1", at("2026-12-08", "11:00"));
    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(s.rows).toHaveLength(1);
    expect(second.row.checkInAt).toEqual(at("2026-12-08", "09:20"));
    expect(second.row.late).toBe(false); // the later, late-looking attempt does not change the first
  });

  it("files a 23:59 UTC check-in under the next local day", async () => {
    const s = memoryStore(P);
    // 23:59 UTC on Mon 7 Dec is 05:59 on Tue 8 Dec in Dhaka (a working day).
    const { row } = await performCheckIn(s, "e1", new Date("2026-12-07T23:59:00Z"));
    expect(row.workDate).toBe("2026-12-08");
  });

  it("works for 40 different people on the same day", async () => {
    const s = memoryStore(P);
    for (let i = 0; i < 40; i++) await performCheckIn(s, `emp${i}`, at("2026-12-08", "09:30"));
    expect(s.rows).toHaveLength(40);
    expect(new Set(s.rows.map((r) => r.employeeId)).size).toBe(40);
  });
});

describe("check-out (FR-M3-03)", () => {
  it("needs an open row", async () => {
    const s = memoryStore(P);
    await expect(performCheckOut(s, "e1", at("2026-12-08", "17:30"))).rejects.toThrow(/not checked in/);
  });

  it("sets the time once and refuses a second check-out", async () => {
    const s = memoryStore(P);
    await performCheckIn(s, "e1", at("2026-12-08", "09:30"));
    const row = await performCheckOut(s, "e1", at("2026-12-08", "17:45"));
    expect(row.checkOutAt).toEqual(at("2026-12-08", "17:45"));
    await expect(performCheckOut(s, "e1", at("2026-12-08", "18:00"))).rejects.toThrow(/already/);
  });

  it("refuses a check-out earlier than the check-in", async () => {
    const s = memoryStore(P);
    await performCheckIn(s, "e1", at("2026-12-08", "10:00"));
    await expect(performCheckOut(s, "e1", at("2026-12-08", "09:00"))).rejects.toThrow(/earlier/);
  });
});
