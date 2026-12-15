// Exit workspace reads and writes (Plan 6.2, FR-M5-01 to -06). Owner: Person A.
// Rules: @/lib/exit-rules and exit-core.ts. This file connects them to the database and records events.
import { descendants } from "@/lib/org-tree";
import { localDate } from "@/lib/hr-policy";
import { canAcceptHandover, canAssignSuccessor, canCompleteTask, canSeeCase, handoverWarning, isAdmin, visibleTasks, type CaseRecord, type HandoverWarning, type TaskKind, type TaskRecord, type TaskState, type Viewer } from "@/lib/exit-rules";
import { rolesFor } from "@/lib/roles";
import { db } from "@/server/db";
import { emit } from "@/server/events";
import { requireRole } from "@/server/guard";
import {
  acceptSuccessorCore, assignSuccessorCore, closeCaseCore, ExitError, openCase, setTaskStateCore,
  type ExitStore, type OpenInputType,
} from "@/server/hr/exit-core";
import { getHolidaySet, getPolicy } from "@/server/hr/policy";

export { ExitError };

const iso = (d: Date) => d.toISOString().slice(0, 10);
const asDate = (s: string) => new Date(`${s}T00:00:00Z`);

type RawCase = { id: string; employeeId: string; lastWorkingDay: Date; reasonCode: string; state: string; tasks: { id: string; caseId: string; kind: string; title: string; ownerId: string | null; successorId: string | null; successorAcceptedAt: Date | null; state: string; dueOn: Date | null }[] };
const toCase = (c: RawCase): CaseRecord => ({
  id: c.id, employeeId: c.employeeId, lastWorkingDay: iso(c.lastWorkingDay), reasonCode: c.reasonCode, state: c.state as TaskState,
  tasks: c.tasks.map((t) => ({ id: t.id, caseId: t.caseId, kind: t.kind as TaskKind, title: t.title, ownerId: t.ownerId, successorId: t.successorId, successorAcceptedAt: t.successorAcceptedAt, state: t.state as TaskState, dueOn: t.dueOn ? iso(t.dueOn) : null })),
});

const dbStore: ExitStore = {
  loadEmployee: async (id) => {
    const e = await db.employee.findUnique({ where: { id }, select: { id: true, status: true, user: { select: { role: true } } } });
    return e ? { id: e.id, status: e.status, role: e.user.role } : null;
  },
  hasOpenCase: async (employeeId) => (await db.exitCase.count({ where: { employeeId, state: "OPEN" } })) > 0,
  insertCase: async (input) => {
    const [c] = await db.$transaction([
      db.exitCase.create({
        data: {
          employeeId: input.employeeId, lastWorkingDay: asDate(input.lastWorkingDay), reasonCode: input.reasonCode,
          tasks: { create: input.tasks.map((t) => ({ kind: t.kind, title: t.title, ownerId: t.ownerId, dueOn: t.dueOn ? asDate(t.dueOn) : null })) },
        },
        select: { id: true },
      }),
      db.employee.update({ where: { id: input.employeeId }, data: { status: "ON_NOTICE" } }),
    ]);
    return c;
  },
  loadCase: async (id) => {
    const c = await db.exitCase.findUnique({ where: { id }, include: { tasks: { orderBy: { id: "asc" } } } });
    return c ? toCase(c) : null;
  },
  loadCaseByTask: async (taskId) => {
    const t = await db.exitTask.findUnique({ where: { id: taskId }, select: { caseId: true } });
    return t ? dbStore.loadCase(t.caseId) : null;
  },
  saveTask: async (id, patch) => {
    const data: { state?: TaskState; successorId?: string | null; successorAcceptedAt?: Date | null } = {};
    if (patch.state !== undefined) data.state = patch.state;
    if (patch.successorId !== undefined) data.successorId = patch.successorId;
    if (patch.successorAcceptedAt !== undefined) data.successorAcceptedAt = patch.successorAcceptedAt;
    await db.exitTask.update({ where: { id }, data: { ...data } as never });
  },
  // This is the only place an employee becomes EXITED (FR-M5-05). The user row stays; sign-in is blocked by active = false.
  finishCase: async (caseId, employeeId, endDate) => {
    const emp = await db.employee.findUniqueOrThrow({ where: { id: employeeId }, select: { userId: true } });
    await db.$transaction(async (tx) => {
      const closed = await tx.exitCase.updateMany({ where: { id: caseId, employeeId, state: "OPEN" }, data: { state: "DONE" } });
      if (!closed.count) throw new ExitError("This exit case is no longer open.");
      await tx.employee.update({ where: { id: employeeId }, data: { status: "EXITED", endDate: asDate(endDate) } });
      await tx.user.update({ where: { id: emp.userId }, data: { active: false, authVersion: { increment: 1 } } });
      await tx.authSession.updateMany({ where: { userId: emp.userId, revokedAt: null }, data: { revokedAt: new Date() } });
      // Capture the anchor after potentially waiting on row locks, immediately before commit.
      await tx.exitCase.update({ where: { id: caseId }, data: { closedAt: new Date(), legacyRetentionAnchorAt: null } });
    });
  },
};

async function viewerFor(user: { id: string; role: Viewer["role"] }): Promise<Viewer> {
  const all = await db.employee.findMany({ select: { id: true, managerId: true, userId: true } });
  const me = all.find((e) => e.userId === user.id);
  return { role: user.role, employeeId: me?.id ?? null, reportIds: me ? descendants(me.id, all) : new Set<string>() };
}

const viewRoles = () => rolesFor("exit.view");

export async function openExitCase(input: OpenInputType): Promise<{ id: string }> {
  const actor = await requireRole(...rolesFor("exit.manage"));
  const policy = await getPolicy();
  const r = await openCase(dbStore, await viewerFor(actor), input, localDate(new Date(), policy));
  await emit(actor.id, "exit.opened", "ExitCase", r.id, { employeeId: input.employeeId, lastWorkingDay: input.lastWorkingDay, tasks: r.taskCount });
  return { id: r.id };
}

export type ExitCaseRow = {
  id: string; employeeId: string; name: string; title: string; lastWorkingDay: string; reasonCode: string; state: TaskState;
  done: number; total: number; warning: HandoverWarning;
};
export type TaskView = TaskRecord & { ownerName: string | null; successorName: string | null; canDone: boolean; canAccept: boolean; canAssign: boolean };
export type ExitCaseDetail = ExitCaseRow & { tasks: TaskView[]; canClose: boolean; canSeeAll: boolean; openHandovers: number; openOther: number; candidates: { id: string; name: string }[] };

async function names(): Promise<Map<string, { name: string; title: string; status: string }>> {
  const rows = await db.employee.findMany({ select: { id: true, title: true, status: true, user: { select: { name: true } } } });
  return new Map(rows.map((e) => [e.id, { name: e.user.name, title: e.title, status: e.status }]));
}

async function context() {
  const [policy, holidays] = await Promise.all([getPolicy(), getHolidaySet()]);
  return { policy, holidays, today: localDate(new Date(), policy) };
}

/** Cases the viewer may see. Owner/Admin: all. Manager: their tree and cases they are involved in. Employee: only cases where they own a task, are successor, or are leaving. */
export async function listExitCases(filter?: { state?: "OPEN" | "DONE" }): Promise<ExitCaseRow[]> {
  const actor = await requireRole(...viewRoles());
  const [viewer, raw, nm, ctx] = await Promise.all([
    viewerFor(actor),
    db.exitCase.findMany({ where: filter?.state ? { state: filter.state } : undefined, include: { tasks: true }, orderBy: [{ state: "asc" }, { lastWorkingDay: "asc" }] }),
    names(),
    context(),
  ]);
  return raw.map(toCase).filter((c) => canSeeCase(viewer, c)).map((c) => {
    const tasks = visibleTasks(viewer, c);
    const e = nm.get(c.employeeId);
    return {
      id: c.id, employeeId: c.employeeId, name: e?.name ?? "Unknown", title: e?.title ?? "", lastWorkingDay: c.lastWorkingDay, reasonCode: c.reasonCode, state: c.state,
      done: tasks.filter((t) => t.state === "DONE").length, total: tasks.length,
      warning: isAdmin(viewer) ? handoverWarning(c, ctx.today, ctx.policy, ctx.holidays) : { warn: false, pending: 0, workingDaysLeft: 0 },
    };
  });
}

/** One case with the tasks the viewer may see, or null when it does not exist or is not theirs to see. */
export async function getExitCase(id: string): Promise<ExitCaseDetail | null> {
  const actor = await requireRole(...viewRoles());
  const [viewer, raw, nm, ctx] = await Promise.all([
    viewerFor(actor),
    db.exitCase.findUnique({ where: { id }, include: { tasks: true } }),
    names(),
    context(),
  ]);
  if (!raw) return null;
  const c = toCase(raw);
  if (!canSeeCase(viewer, c)) return null;
  const tasks = visibleTasks(viewer, c);
  const e = nm.get(c.employeeId);
  const nameOf = (x: string | null) => (x ? nm.get(x)?.name ?? null : null);
  const seeAll = tasks.length === c.tasks.length;
  const staff = canAssignSuccessor(viewer, c) ? [...nm.entries()].filter(([k, v]) => k !== c.employeeId && v.status !== "EXITED").map(([k, v]) => ({ id: k, name: v.name })).sort((a, b) => a.name.localeCompare(b.name)) : [];
  return {
    id: c.id, employeeId: c.employeeId, name: e?.name ?? "Unknown", title: e?.title ?? "", lastWorkingDay: c.lastWorkingDay, reasonCode: c.reasonCode, state: c.state,
    done: tasks.filter((t) => t.state === "DONE").length, total: tasks.length,
    warning: seeAll ? handoverWarning(c, ctx.today, ctx.policy, ctx.holidays) : { warn: false, pending: 0, workingDaysLeft: 0 },
    tasks: tasks.map((t) => ({
      ...t, ownerName: nameOf(t.ownerId), successorName: nameOf(t.successorId),
      canDone: c.state === "OPEN" && canCompleteTask(viewer, t), canAccept: canAcceptHandover(viewer, t, c), canAssign: c.state === "OPEN" && t.kind === "HANDOVER" && t.state === "OPEN" && canAssignSuccessor(viewer, c),
    })),
    canClose: isAdmin(viewer) && c.state === "OPEN",
    canSeeAll: seeAll,
    openHandovers: c.tasks.filter((t) => t.kind === "HANDOVER" && t.state === "OPEN").length,
    openOther: c.tasks.filter((t) => t.kind !== "HANDOVER" && t.state === "OPEN").length,
    candidates: staff,
  };
}

export async function assignSuccessor(taskId: string, successorId: string): Promise<void> {
  const actor = await requireRole(...viewRoles());
  const r = await assignSuccessorCore(dbStore, await viewerFor(actor), taskId, successorId);
  await emit(actor.id, "exit.task.updated", "ExitTask", taskId, { caseId: r.caseId, successorId });
}

export async function acceptSuccessor(taskId: string): Promise<void> {
  const actor = await requireRole(...viewRoles());
  const r = await acceptSuccessorCore(dbStore, await viewerFor(actor), taskId, new Date());
  await emit(actor.id, "exit.successor.accepted", "ExitTask", taskId, { caseId: r.caseId });
}

export async function setTaskState(taskId: string, state: "DONE" | "OPEN"): Promise<void> {
  const actor = await requireRole(...viewRoles());
  const r = await setTaskStateCore(dbStore, await viewerFor(actor), taskId, state);
  await emit(actor.id, "exit.task.updated", "ExitTask", taskId, { caseId: r.caseId, state });
}

export async function closeExitCase(caseId: string, reason?: string): Promise<void> {
  const actor = await requireRole(...rolesFor("exit.manage"));
  const r = await closeCaseCore(dbStore, await viewerFor(actor), caseId, reason);
  await emit(actor.id, "exit.closed", "ExitCase", caseId, { employeeId: r.employeeId, ...(r.overridden ? { reason: reason?.trim() } : {}) });
}

/** People who can be chosen for a new exit case (not already exited, not the Owner). */
export async function listLeaverCandidates(): Promise<{ id: string; label: string }[]> {
  await requireRole(...rolesFor("exit.manage"));
  const rows = await db.employee.findMany({ where: { status: "ACTIVE", user: { role: { not: "SUPER_ADMIN" } } }, select: { id: true, title: true, user: { select: { name: true } } }, orderBy: { user: { name: "asc" } } });
  return rows.map((e) => ({ id: e.id, label: `${e.user.name}, ${e.title}` }));
}
