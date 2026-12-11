// Work policy maths (Plan 6.1, FR-M3-08). Pure code: no database, no clock, no I/O.
// Owner: Person A. Dates are ISO strings (YYYY-MM-DD) in the organisation's time zone;
// instants are JavaScript Dates in UTC. Every function takes the policy explicitly.
import { DateTime } from "luxon";

export type Policy = {
  timezone: string;
  workStart: string; // "HH:mm"
  graceMinutes: number;
  standardHours: number;
  weekendDays: number[]; // 0=Sunday ... 6=Saturday
};

export const DEFAULT_POLICY: Policy = {
  timezone: "Asia/Dhaka",
  workStart: "09:30",
  graceMinutes: 15,
  standardHours: 8,
  weekendDays: [5, 6], // Friday and Saturday
};

export type DayStatus = "on_time" | "late" | "absent" | "on_leave" | "weekend" | "holiday" | "upcoming";

const day = (iso: string, p: Policy) => DateTime.fromISO(iso, { zone: p.timezone });

/** Luxon numbers Monday 1 to Sunday 7; the policy uses Sunday 0 to Saturday 6. */
const policyWeekday = (d: DateTime) => d.weekday % 7;

/** The local calendar date (YYYY-MM-DD) of an instant. 23:59 UTC is already the next day in Dhaka. */
export function localDate(instant: Date, p: Policy): string {
  return DateTime.fromJSDate(instant, { zone: p.timezone }).toISODate()!;
}

/** Minutes since local midnight of an instant. */
export function localMinutes(instant: Date, p: Policy): number {
  const d = DateTime.fromJSDate(instant, { zone: p.timezone });
  return d.hour * 60 + d.minute;
}

export function isWeekend(isoDate: string, p: Policy): boolean {
  return p.weekendDays.includes(policyWeekday(day(isoDate, p)));
}

export function isWorkingDay(isoDate: string, p: Policy, holidays: Set<string>): boolean {
  return !isWeekend(isoDate, p) && !holidays.has(isoDate);
}

/** Local time after which a check-in counts as late: work start plus the grace period, in minutes. */
export function lateLimitMinutes(p: Policy): number {
  const [h, m] = p.workStart.split(":").map(Number);
  return h * 60 + m + p.graceMinutes;
}

/** Late means strictly after the limit: with 09:30 and 15 minutes, 09:45 is on time and 09:46 is late. */
export function isLate(checkInUtc: Date, p: Policy): boolean {
  return localMinutes(checkInUtc, p) > lateLimitMinutes(p);
}

/** Working days from start to end, both included. Zero when end is before start. */
export function leaveDays(startIso: string, endIso: string, p: Policy, holidays: Set<string>): number {
  let n = 0;
  for (let d = day(startIso, p); d <= day(endIso, p); d = d.plus({ days: 1 })) {
    if (isWorkingDay(d.toISODate()!, p, holidays)) n++;
  }
  return n;
}

/** The date `days` working days after start (start itself is not counted). Zero days returns start. */
export function addWorkingDays(startIso: string, days: number, p: Policy, holidays: Set<string>): string {
  let d = day(startIso, p);
  let left = Math.max(0, Math.floor(days));
  while (left > 0) {
    d = d.plus({ days: 1 });
    if (isWorkingDay(d.toISODate()!, p, holidays)) left--;
  }
  return d.toISODate()!;
}

/** Hours between check-in and check-out, to one decimal place. Never negative. */
export function hoursWorked(checkInUtc: Date, checkOutUtc: Date | null): number {
  if (!checkOutUtc) return 0;
  const ms = checkOutUtc.getTime() - checkInUtc.getTime();
  return ms > 0 ? Math.round((ms / 3_600_000) * 10) / 10 : 0;
}

/**
 * The status of one person on one local date (FR-M3-05).
 * Absent means: a working day, no row, no approved leave, and the late limit has passed.
 * Today before the late limit is "upcoming", so nobody is marked absent in the morning.
 */
export function dayStatus(input: {
  date: string;
  now: Date;
  policy: Policy;
  holidays: Set<string>;
  row: { checkInAt: Date | null; late: boolean } | null;
  onLeave: boolean;
}): DayStatus {
  const { date, now, policy, holidays, row, onLeave } = input;
  if (isWeekend(date, policy)) return "weekend";
  if (holidays.has(date)) return "holiday";
  if (onLeave) return "on_leave";
  if (row?.checkInAt) return row.late ? "late" : "on_time";
  const today = localDate(now, policy);
  if (date > today) return "upcoming";
  if (date === today && localMinutes(now, policy) <= lateLimitMinutes(policy)) return "upcoming";
  return "absent";
}
