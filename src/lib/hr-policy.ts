// Work policy (Plan 6.1). Pure code. Owner: Person A.
// PHASE 0: signatures and the default policy only. Phase 1 (A, delivered first
// among its tasks) implements the bodies and their unit tests.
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

const notYet = (name: string) => {
  throw new Error(`${name} is not implemented until Phase 1`);
};

export function isWorkingDay(_isoDate: string, _p: Policy, _holidays: Set<string>): boolean {
  return notYet("isWorkingDay");
}

export function isLate(_checkInUtc: Date, _p: Policy): boolean {
  return notYet("isLate");
}

export function leaveDays(_startIso: string, _endIso: string, _p: Policy, _holidays: Set<string>): number {
  return notYet("leaveDays");
}

export function addWorkingDays(_startIso: string, _days: number, _p: Policy, _holidays: Set<string>): string {
  return notYet("addWorkingDays");
}
