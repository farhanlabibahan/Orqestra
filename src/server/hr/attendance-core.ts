// Check-in and check-out rules (FR-M3-01 to -04). Owner: Person A.
// The rules live here, away from the database, so they can be tested with a fake store.
// The database-backed wrapper is attendance.ts.
import { isLate, isWorkingDay, isWeekend, localDate, type Policy } from "@/lib/hr-policy";

export class AttendanceError extends Error {}

export type Row = { employeeId: string; workDate: string; checkInAt: Date | null; checkOutAt: Date | null; late: boolean };

export type AttendanceStore = {
  policy: Policy;
  holidays: Set<string>;
  /** The row for this person and local date, or null. */
  find(employeeId: string, workDate: string): Promise<Row | null>;
  /** Insert, or return the row that already exists for (employeeId, workDate). Must never create two. */
  upsert(row: Row): Promise<Row>;
  /** Set the check-out time on an existing row. */
  setCheckOut(employeeId: string, workDate: string, at: Date): Promise<Row>;
};

export async function performCheckIn(store: AttendanceStore, employeeId: string, now: Date): Promise<{ row: Row; created: boolean }> {
  const workDate = localDate(now, store.policy);
  if (isWeekend(workDate, store.policy)) throw new AttendanceError("Today is a weekend, so there is nothing to check in to.");
  if (!isWorkingDay(workDate, store.policy, store.holidays)) throw new AttendanceError("Today is a holiday, so there is nothing to check in to.");

  const row = await store.upsert({ employeeId, workDate, checkInAt: now, checkOutAt: null, late: isLate(now, store.policy) });
  // A second check-in the same day returns the first row untouched (FR-M3-02).
  return { row, created: row.checkInAt?.getTime() === now.getTime() };
}

export async function performCheckOut(store: AttendanceStore, employeeId: string, now: Date): Promise<Row> {
  const workDate = localDate(now, store.policy);
  const row = await store.find(employeeId, workDate);
  if (!row?.checkInAt) throw new AttendanceError("You have not checked in today.");
  if (row.checkOutAt) throw new AttendanceError("You have already checked out today.");
  if (now.getTime() < row.checkInAt.getTime()) throw new AttendanceError("The check-out time is earlier than your check-in.");
  return store.setCheckOut(employeeId, workDate, now);
}

/** An in-memory store for tests and demos. */
export function memoryStore(policy: Policy, holidays: Set<string> = new Set()): AttendanceStore & { rows: Row[] } {
  const rows: Row[] = [];
  const at = (e: string, d: string) => rows.find((r) => r.employeeId === e && r.workDate === d) ?? null;
  return {
    policy,
    holidays,
    rows,
    find: async (e, d) => at(e, d),
    upsert: async (row) => {
      const existing = at(row.employeeId, row.workDate);
      if (existing) return existing;
      rows.push(row);
      return row;
    },
    setCheckOut: async (e, d, when) => {
      const r = at(e, d)!;
      r.checkOutAt = when;
      return r;
    },
  };
}
