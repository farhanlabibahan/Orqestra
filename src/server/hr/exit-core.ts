// Exit workspace operations (FR-M5-01 to -05). Owner: Person A.
// The rules are in @/lib/exit-rules; this file orders the steps against an injected store. exit.ts connects it to the database.
import { z } from "zod";
import {
  buildTemplate, canAcceptHandover, canAssignSuccessor, canCompleteTask, checkClose, isAdmin, REASONS,
  type CaseRecord, type NewTask, type TaskRecord, type Viewer,
} from "@/lib/exit-rules";

export class ExitError extends Error {}

export type EmployeeInfo = { id: string; status: "ACTIVE" | "ON_NOTICE" | "EXITED"; role: string };

export interface ExitStore {
  loadEmployee(id: string): Promise<EmployeeInfo | null>;
  hasOpenCase(employeeId: string): Promise<boolean>;
  /** Creates the case and its tasks, and sets the employee ON_NOTICE, in one step. */
  insertCase(input: { employeeId: string; lastWorkingDay: string; reasonCode: string; tasks: NewTask[] }): Promise<{ id: string }>;
  loadCase(id: string): Promise<CaseRecord | null>;
  loadCaseByTask(taskId: string): Promise<CaseRecord | null>;
  saveTask(id: string, patch: Partial<Pick<TaskRecord, "successorId" | "successorAcceptedAt" | "state">>): Promise<void>;
  /** Case DONE, employee EXITED with end date (the last working day), account deactivated, in one step. */
  finishCase(caseId: string, employeeId: string, endDate: string): Promise<void>;
}

const OpenInput = z.object({
  employeeId: z.string().min(1, "Choose an employee"),
  lastWorkingDay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the last working day"),
  reasonCode: z.enum(REASONS.map((r) => r.code) as [string, ...string[]], "Choose a reason"),
  responsibilities: z.array(z.string().trim().max(200)).max(30).default([]),
});
export type OpenInputType = z.input<typeof OpenInput>;

export async function openCase(store: ExitStore, viewer: Viewer, raw: OpenInputType, today: string): Promise<{ id: string; taskCount: number }> {
  if (!isAdmin(viewer)) throw new ExitError("Only an Admin can open an exit case.");
  const parsed = OpenInput.safeParse(raw);
  if (!parsed.success) throw new ExitError(parsed.error.issues[0]?.message ?? "Check the form.");
  const v = parsed.data;
  if (v.lastWorkingDay < today) throw new ExitError("The last working day cannot be in the past.");
  const emp = await store.loadEmployee(v.employeeId);
  if (!emp) throw new ExitError("That person was not found.");
  if (emp.role === "SUPER_ADMIN") throw new ExitError("The Owner cannot leave through an exit case.");
  if (emp.role === "ADMIN" && viewer.role !== "SUPER_ADMIN") throw new ExitError("Only a Super Admin can offboard an HR Admin.");
  if (emp.status === "EXITED") throw new ExitError("That person has already left.");
  if (await store.hasOpenCase(emp.id)) throw new ExitError("That person already has an open exit case.");
  const tasks = buildTemplate({ responsibilities: v.responsibilities, lastWorkingDay: v.lastWorkingDay, leaverId: emp.id, accessOwnerId: viewer.employeeId });
  const { id } = await store.insertCase({ employeeId: emp.id, lastWorkingDay: v.lastWorkingDay, reasonCode: v.reasonCode, tasks });
  return { id, taskCount: tasks.length };
}

function need<T>(x: T | null, msg: string): T {
  if (!x) throw new ExitError(msg);
  return x;
}

export async function assignSuccessorCore(store: ExitStore, viewer: Viewer, taskId: string, successorId: string): Promise<{ caseId: string }> {
  const c = need(await store.loadCaseByTask(taskId), "That task was not found.");
  const t = c.tasks.find((x) => x.id === taskId)!;
  if (!canAssignSuccessor(viewer, c)) throw new ExitError("Only an Admin or the manager can choose a successor.");
  if (t.kind !== "HANDOVER") throw new ExitError("Only handover tasks have a successor.");
  if (c.state !== "OPEN" || t.state !== "OPEN") throw new ExitError("This task is closed.");
  if (successorId === c.employeeId) throw new ExitError("The departing person cannot be their own successor.");
  const s = need(await store.loadEmployee(successorId), "Choose a successor from the list.");
  if (s.status === "EXITED") throw new ExitError("That person has already left.");
  await store.saveTask(taskId, { successorId, successorAcceptedAt: null });
  return { caseId: c.id };
}

export async function acceptSuccessorCore(store: ExitStore, viewer: Viewer, taskId: string, now: Date): Promise<{ caseId: string }> {
  const c = need(await store.loadCaseByTask(taskId), "That task was not found.");
  const t = c.tasks.find((x) => x.id === taskId)!;
  if (!canAcceptHandover(viewer, t, c)) throw new ExitError("Only the named successor can accept this handover.");
  await store.saveTask(taskId, { successorAcceptedAt: now });
  return { caseId: c.id };
}

export async function setTaskStateCore(store: ExitStore, viewer: Viewer, taskId: string, state: "DONE" | "OPEN"): Promise<{ caseId: string }> {
  const c = need(await store.loadCaseByTask(taskId), "That task was not found.");
  const t = c.tasks.find((x) => x.id === taskId)!;
  if (!canCompleteTask(viewer, t)) throw new ExitError("Only the task owner or an Admin can change this task.");
  if (c.state !== "OPEN") throw new ExitError("This exit case is closed.");
  await store.saveTask(taskId, { state });
  return { caseId: c.id };
}

export async function closeCaseCore(store: ExitStore, viewer: Viewer, caseId: string, reason: string | undefined): Promise<{ overridden: boolean; employeeId: string }> {
  if (!isAdmin(viewer)) throw new ExitError("Only an Admin can close an exit case.");
  const c = need(await store.loadCase(caseId), "That exit case was not found.");
  const employee = need(await store.loadEmployee(c.employeeId), "That person was not found.");
  if (employee.role === "SUPER_ADMIN" || (employee.role === "ADMIN" && viewer.role !== "SUPER_ADMIN")) {
    throw new ExitError("You cannot deactivate this account through this exit case.");
  }
  const r = checkClose(c, reason);
  if (!r.ok) throw new ExitError(r.error);
  await store.finishCase(c.id, c.employeeId, c.lastWorkingDay);
  return { overridden: r.overridden, employeeId: c.employeeId };
}
