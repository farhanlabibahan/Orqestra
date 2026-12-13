import { db } from "@/server/db";
import type { ApiScope } from "./api-keys";

export const RESOURCES = {
  employees: { scope: "employees:read", description: "Employee directory" },
  leave: { scope: "leave:read", description: "Leave request status and dates" },
  applications: { scope: "hiring:read", description: "Applications and pipeline stages" },
  "agent-proposals": { scope: "agents:read", description: "Agent proposals and their decisions" },
  "exit-cases": { scope: "exit:read", description: "Exit cases" },
  events: { scope: "events:read", description: "Audit event envelope" },
} as const satisfies Record<string, { scope: ApiScope; description: string }>;

export type Resource = keyof typeof RESOURCES;

export async function readResource(resource: Resource, limit: number, cursor?: string) {
  const page = {
    where: cursor ? { id: { gt: cursor } } : {},
    orderBy: { id: "asc" } as const,
    take: limit + 1,
  };
  const sources = {
    employees: () => db.employee.findMany({ ...page, select: {
      id: true, title: true, departmentId: true, managerId: true, startDate: true, endDate: true, status: true,
      user: { select: { name: true, email: true, active: true } },
    } }),
    leave: () => db.leaveRequest.findMany({ ...page, select: {
      id: true, employeeId: true, typeId: true, startDate: true, endDate: true, days: true, state: true, createdAt: true, decidedAt: true,
    } }),
    applications: () => db.application.findMany({ ...page, select: {
      id: true, jobId: true, stage: true, stageChangedAt: true, source: true, createdAt: true,
    } }),
    "agent-proposals": () => db.agentProposal.findMany({ ...page, select: {
      id: true, agentId: true, versionId: true, kind: true, severity: true, title: true, body: true, subjectType: true,
      subjectId: true, recipientUserId: true, state: true, createdAt: true,
    } }),
    "exit-cases": () => db.exitCase.findMany({ ...page, select: {
      id: true, employeeId: true, state: true, lastWorkingDay: true, createdAt: true,
    } }),
    events: () => db.event.findMany({ ...page, select: {
      id: true, verb: true, at: true, actorId: true, subjectType: true, subjectId: true,
    } }),
  };
  const rows = await sources[resource]();
  const data = rows.slice(0, limit);
  return { data, nextCursor: rows.length > limit ? data.at(-1)?.id ?? null : null };
}
