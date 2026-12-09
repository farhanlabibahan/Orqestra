// Exit workspace rules (FR-M5). Pure code: no database, no clock. Owner: Person A.
// Dates are ISO strings (YYYY-MM-DD) in the organisation's time zone.
import { DateTime } from "luxon";
import { leaveDays, type Policy } from "@/lib/hr-policy";
import type { RoleName } from "@/lib/roles";

export type TaskKind = "HANDOVER" | "ACCESS" | "ASSET" | "KNOWLEDGE";
export type TaskState = "OPEN" | "DONE" | "REJECTED";
export const KIND_ORDER: TaskKind[] = ["HANDOVER", "ACCESS", "ASSET", "KNOWLEDGE"];
export const REASONS = [
  { code: "resignation", label: "Resignation" },
  { code: "end_of_contract", label: "End of contract" },
  { code: "other", label: "Other" },
] as const;
export const WARNING_WORKING_DAYS = 5;

export type TaskRecord = {
  id: string;
  caseId: string;
  kind: TaskKind;
  title: string;
  ownerId: string | null;
  successorId: string | null;
  successorAcceptedAt: Date | null;
  state: TaskState;
  dueOn: string | null;
};
export type CaseRecord = {
  id: string;
  employeeId: string;
  lastWorkingDay: string;
  reasonCode: string;
  state: TaskState;
  tasks: TaskRecord[];
};
export type NewTask = Pick<TaskRecord, "kind" | "title" | "ownerId" | "dueOn">;

/** Who is looking: role, own employee record, and the employees below them in the reporting tree. */
export type Viewer = { role: RoleName; employeeId: string | null; reportIds: Set<string> };

export const isAdmin = (v: Viewer) => v.role === "OWNER" || v.role === "ADMIN";

/** FR-M5-01: one HANDOVER per responsibility the manager entered, plus one ACCESS, ASSET and KNOWLEDGE task. */
export function buildTemplate(input: { responsibilities: string[]; lastWorkingDay: string; leaverId: string; accessOwnerId: string | null }): NewTask[] {
  const due = input.lastWorkingDay;
  const handovers: NewTask[] = input.responsibilities
    .map((r) => r.trim())
    .filter(Boolean)
    .map((r) => ({ kind: "HANDOVER", title: `Hand over: ${r}`, ownerId: input.leaverId, dueOn: due }));
  return [
    ...handovers,
    { kind: "ACCESS", title: "Remove system and building access", ownerId: input.accessOwnerId, dueOn: due },
    { kind: "ASSET", title: "Return laptop, badge and other equipment", ownerId: input.leaverId, dueOn: due },
    { kind: "KNOWLEDGE", title: "Write down key knowledge and where files live", ownerId: input.leaverId, dueOn: due },
  ];
}

export const isInvolved = (t: TaskRecord, employeeId: string | null) => !!employeeId && (t.ownerId === employeeId || t.successorId === employeeId);

/** A case is visible to Owner/Admin, to a Manager for their reporting tree, and to anyone who owns a task, is a named successor, or is the departing person. */
export function canSeeCase(v: Viewer, c: CaseRecord): boolean {
  if (isAdmin(v)) return true;
  if (v.employeeId && c.employeeId === v.employeeId) return true;
  if (v.role === "MANAGER" && v.reportIds.has(c.employeeId)) return true;
  return c.tasks.some((t) => isInvolved(t, v.employeeId));
}

/** Admins and the manager of the departing person see every task; everyone else sees only the tasks that name them. */
export function visibleTasks(v: Viewer, c: CaseRecord): TaskRecord[] {
  if (!canSeeCase(v, c)) return [];
  if (isAdmin(v) || (v.role === "MANAGER" && v.reportIds.has(c.employeeId))) return c.tasks;
  return c.tasks.filter((t) => isInvolved(t, v.employeeId));
}

export const canAssignSuccessor = (v: Viewer, c: CaseRecord) => isAdmin(v) || (v.role === "MANAGER" && v.reportIds.has(c.employeeId));
export const canCompleteTask = (v: Viewer, t: TaskRecord) => isAdmin(v) || (!!v.employeeId && t.ownerId === v.employeeId);
/** Only the named successor accepts; no one can accept on their behalf, and not the departing person. */
export const canAcceptHandover = (v: Viewer, t: TaskRecord, c: CaseRecord) =>
  t.kind === "HANDOVER" && !!v.employeeId && t.successorId === v.employeeId && v.employeeId !== c.employeeId && !t.successorAcceptedAt && t.state === "OPEN" && c.state === "OPEN";

export type Closable = { ok: true; overridden: boolean } | { ok: false; error: string };

/** FR-M5-05: no open task, or an open HANDOVER only when the Admin gives a reason. Other open tasks always block. */
export function checkClose(c: CaseRecord, reason?: string): Closable {
  if (c.state !== "OPEN") return { ok: false, error: "This exit case is already closed." };
  const open = c.tasks.filter((t) => t.state === "OPEN");
  if (open.length === 0) return { ok: true, overridden: false };
  const blocking = open.filter((t) => t.kind !== "HANDOVER");
  if (blocking.length > 0) return { ok: false, error: `Finish the open tasks first: ${blocking.length} still open.` };
  if (!reason?.trim()) return { ok: false, error: "A handover is still open. Enter a reason to close anyway." };
  return { ok: true, overridden: true };
}

export type HandoverWarning = { warn: boolean; pending: number; workingDaysLeft: number };

/** FR-M5-04: warn when the case is open, some handover has no accepted successor, and the last day is within 5 working days (counting days after today up to and including the last day). */
export function handoverWarning(c: CaseRecord, today: string, policy: Policy, holidays: Set<string>): HandoverWarning {
  const pending = c.tasks.filter((t) => t.kind === "HANDOVER" && t.state === "OPEN" && !t.successorAcceptedAt).length;
  const tomorrow = DateTime.fromISO(today, { zone: policy.timezone }).plus({ days: 1 }).toISODate()!;
  const workingDaysLeft = leaveDays(tomorrow, c.lastWorkingDay, policy, holidays);
  return { warn: c.state === "OPEN" && pending > 0 && workingDaysLeft <= WARNING_WORKING_DAYS, pending, workingDaysLeft };
}
