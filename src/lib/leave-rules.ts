// Leave rules (FR-M4-02, -04, -05, -07). Pure code: no database, no clock, no I/O. Owner: Person A.
import { DateTime } from "luxon";
import { leaveDays, type Policy } from "@/lib/hr-policy";

export const BACKDATE_LIMIT_DAYS = 7;
export const DEFAULT_LEAVE_TYPES = [
  { name: "Annual leave", annualDays: 14, paid: true },
  { name: "Casual leave", annualDays: 10, paid: true },
  { name: "Sick leave", annualDays: 14, paid: true },
  { name: "Unpaid leave", annualDays: 0, paid: false },
] as const;

export type LeaveState = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
export type Range = { start: string; end: string }; // ISO dates

/** A type with an allowance of 0 (unpaid) has no balance limit. */
export const isLimited = (annualDays: number) => annualDays > 0;

const overlaps = (a: Range, b: Range) => a.start <= b.end && b.start <= a.end;

/** Working days of an approved request that fall inside one calendar year. */
export function daysInYear(r: Range, year: number, p: Policy, holidays: Set<string>): number {
  const from = r.start > `${year}-01-01` ? r.start : `${year}-01-01`;
  const to = r.end < `${year}-12-31` ? r.end : `${year}-12-31`;
  return from > to ? 0 : leaveDays(from, to, p, holidays);
}

/** Allowance minus approved days this calendar year. Computed on read, never stored (FR-M4-05). */
export function balance(annualDays: number, approved: Range[], year: number, p: Policy, holidays: Set<string>) {
  const used = approved.reduce((n, r) => n + daysInYear(r, year, p, holidays), 0);
  return { allowance: annualDays, used, remaining: Math.max(0, annualDays - used) };
}

export type RequestCheck = {
  range: Range;
  today: string; // local date
  policy: Policy;
  holidays: Set<string>;
  annualDays: number;
  approvedThisYear: Range[]; // approved requests of the same type
  others: { range: Range; state: LeaveState }[]; // this person's other requests
};

/** Returns a plain-language reason the request is refused, or null when it is fine. */
export function checkRequest(c: RequestCheck): { error: string | null; days: number } {
  const { range, today, policy, holidays } = c;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(range.start) || !/^\d{4}-\d{2}-\d{2}$/.test(range.end)) return { error: "Choose valid dates.", days: 0 };
  if (range.end < range.start) return { error: "The end date is before the start date.", days: 0 };
  const days = leaveDays(range.start, range.end, policy, holidays);
  if (days === 0) return { error: "That range has no working days.", days };

  const earliest = DateTime.fromISO(today, { zone: policy.timezone }).minus({ days: BACKDATE_LIMIT_DAYS }).toISODate()!;
  if (range.start < earliest) return { error: `Leave can be requested up to ${BACKDATE_LIMIT_DAYS} days after it started, not earlier.`, days };

  if (c.others.some((o) => (o.state === "PENDING" || o.state === "APPROVED") && overlaps(o.range, range))) {
    return { error: "You already have leave on some of those days.", days };
  }
  if (isLimited(c.annualDays)) {
    const year = Number(range.start.slice(0, 4));
    const left = balance(c.annualDays, c.approvedThisYear, year, policy, holidays).remaining;
    if (days > left) return { error: `You have ${left} day${left === 1 ? "" : "s"} left of this type and asked for ${days}.`, days };
  }
  return { error: null, days };
}

export type DecideCheck = {
  actorUserId: string;
  actorRole: string;
  requesterUserId: string;
  requesterManagerUserId: string | null; // the requester's direct manager
  state: LeaveState;
};

/** FR-M4-04: the requester's manager or an Admin/Owner; never the requester; only from PENDING. */
export function checkDecision(c: DecideCheck): string | null {
  if (c.state !== "PENDING") return "This request has already been decided.";
  if (c.actorUserId === c.requesterUserId) return "You cannot decide your own leave.";
  const isAdmin = c.actorRole === "OWNER" || c.actorRole === "ADMIN";
  if (isAdmin) return null;
  if (c.actorRole === "MANAGER" && c.requesterManagerUserId === c.actorUserId) return null;
  return "Only the person's manager or an admin can decide this.";
}

/** FR-M4-07: who may read the free-text reason and the decision note. */
export function canSeeReason(c: { viewerUserId: string; viewerRole: string; requesterUserId: string; requesterManagerUserId: string | null }): boolean {
  if (c.viewerUserId === c.requesterUserId) return true;
  if (c.viewerRole === "OWNER" || c.viewerRole === "ADMIN") return true;
  return c.viewerRole === "MANAGER" && c.requesterManagerUserId === c.viewerUserId;
}
