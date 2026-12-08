// Month totals for one employee (FR-M3-06). Pure code. Owner: Person A.
import type { DayStatus } from "@/lib/hr-policy";

export type SummaryLine = { status: DayStatus; hours: number };
export type MonthSummary = { presentDays: number; lateDays: number; absentDays: number; leaveDays: number; hours: number };

/** Days present counts on-time and late days. Weekends, holidays and days not yet reached are not counted. */
export function summariseMonth(lines: SummaryLine[]): MonthSummary {
  const out: MonthSummary = { presentDays: 0, lateDays: 0, absentDays: 0, leaveDays: 0, hours: 0 };
  for (const l of lines) {
    if (l.status === "on_time" || l.status === "late") {
      out.presentDays++;
      out.hours += l.hours;
      if (l.status === "late") out.lateDays++;
    } else if (l.status === "absent") out.absentDays++;
    else if (l.status === "on_leave") out.leaveDays++;
  }
  out.hours = Math.round(out.hours * 10) / 10;
  return out;
}

/** The month before or after "YYYY-MM". */
export function shiftMonth(ym: string, by: number): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export const isMonth = (v: string | undefined): v is string => Boolean(v && /^\d{4}-(0[1-9]|1[0-2])$/.test(v));
