import { DateTime } from "luxon";
import type { Prisma } from "@prisma/client";
import { ADMIN_ROLES } from "@/lib/roles";
import { db } from "@/server/db";
import { requireRole } from "@/server/guard";
import { getHolidaySet, getPolicy } from "@/server/hr/policy";
import { attendanceMetrics, dateOnly } from "./attendance-metrics";
import { csvCell } from "./csv";
import { DAY_MS, readStageAgeRules, stageAgeFilters } from "./stage-age";

export type ImpactInput = { from?: string; to?: string; adminHours?: string };
const HOUR_MS = 3_600_000;
export const IMPACT_LABELS = [
  "HR admin hours per week", "Attendance record accuracy", "Leave decision time", "Candidate first-response time",
  "On-time handover completion", "Stuck-item age", "Evidence coverage", "Proposal usefulness",
] as const;

type Metric = { id: number; value: number | null; unit: "%" | "hours" | "days"; sample: number | null; basis: string };
export class ImpactError extends Error {}

export function median(values: number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return values.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function percent(part: number, total: number) {
  return total > 0 ? part * 100 / total : null;
}

export function impactPeriod(input: ImpactInput, now: DateTime) {
  const parse = (date: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new ImpactError("Use dates in YYYY-MM-DD format.");
    return DateTime.fromISO(date, { zone: now.zone });
  };
  const today = now.startOf("day");
  const from = input.from ? parse(input.from) : today.minus({ days: 30 });
  const until = input.to ? parse(input.to).plus({ days: 1 }) : today;
  if (!from.isValid || !until.isValid || from >= until || until > today || until.diff(from, "days").days > 366) {
    throw new ImpactError("Choose up to 366 completed days in order.");
  }
  const selfReported = input.adminHours?.trim() ? Number(input.adminHours) : null;
  if (selfReported !== null && (!Number.isFinite(selfReported) || selfReported < 0)) throw new ImpactError("Enter a valid number of self-reported hours.");
  return { from, until, selfReported };
}

function stateOf(meta: Prisma.JsonValue) {
  return meta && typeof meta === "object" && !Array.isArray(meta) ? meta.state : null;
}

const elapsed = (later: Date, earlier: Date, divisor: number) => (later.getTime() - earlier.getTime()) / divisor;

export async function impactReport(input: ImpactInput, asOf = new Date()) {
  const actor = await requireRole(...ADMIN_ROLES);
  const [policy, holidays] = await Promise.all([getPolicy(), getHolidaySet()]);
  const now = DateTime.fromJSDate(asOf, { zone: policy.timezone });
  const { from, until, selfReported } = impactPeriod(input, now);
  const fromDate = from.toISODate()!;
  const untilDate = until.toISODate()!;
  const time = { gte: from.toJSDate(), lt: until.toJSDate() };
  const stageRules = stageAgeFilters(asOf, readStageAgeRules());
  return db.$transaction(async (tx) => {
    const [attendance, leave, applications, handovers, stuck, reviews, decisions] = await Promise.all([
      attendanceMetrics(fromDate, untilDate, policy, holidays, tx),
      tx.leaveRequest.findMany({ where: { decidedAt: time }, select: { createdAt: true, decidedAt: true } }),
      tx.application.findMany({ where: { createdAt: time }, select: { id: true, createdAt: true } }),
      tx.exitTask.findMany({ where: { kind: "HANDOVER", case: { lastWorkingDay: { gte: dateOnly(fromDate), lt: dateOnly(untilDate) } } },
        select: { id: true, successorAcceptedAt: true, state: true, case: { select: { lastWorkingDay: true } } } }),
      stageRules.length ? tx.application.findMany({ where: { OR: stageRules }, select: { stageChangedAt: true } }) : Promise.resolve([]),
      tx.aiEvaluation.findMany({ where: { createdAt: time }, orderBy: [{ applicationId: "asc" }, { createdAt: "desc" }, { id: "desc" }],
        distinct: ["applicationId"], select: { criteria: true } }),
      tx.agentProposal.groupBy({ by: ["state"], where: { createdAt: time, state: { in: ["ACCEPTED", "DISMISSED"] } }, _count: true }),
    ]);
    const [changes, handoverChanges] = await Promise.all([
      tx.event.findMany({ where: { verb: "application.stage_changed", subjectType: "Application", subjectId: { in: applications.map(({ id }) => id) },
        at: { lt: time.lt } }, orderBy: { at: "asc" }, select: { subjectId: true, at: true } }),
      tx.event.findMany({ where: { verb: "exit.task.updated", subjectType: "ExitTask", subjectId: { in: handovers.map(({ id }) => id) } },
        orderBy: { at: "desc" }, select: { subjectId: true, at: true, meta: true } }),
    ]);
    const firstResponse = new Map<string, Date>();
    for (const { subjectId, at } of changes) if (!firstResponse.has(subjectId)) firstResponse.set(subjectId, at);
    const responseTimes = applications.flatMap(({ id, createdAt }) => {
      const first = firstResponse.get(id);
      return first && first >= createdAt ? [elapsed(first, createdAt, DAY_MS)] : [];
    });
    const done = new Map<string, Date>();
    for (const row of handoverChanges) if (stateOf(row.meta) === "DONE" && !done.has(row.subjectId)) done.set(row.subjectId, row.at);
    const onTime = handovers.filter((task) => {
      const closed = done.get(task.id);
      const deadline = DateTime.fromISO(task.case.lastWorkingDay.toISOString().slice(0, 10), { zone: policy.timezone }).toJSDate();
      return task.state === "DONE" && closed && closed < deadline && task.successorAcceptedAt && task.successorAcceptedAt < deadline;
    }).length;
    const evaluated = reviews.flatMap(({ criteria }) => Array.isArray(criteria) ? criteria : [])
      .filter((item): item is Prisma.JsonObject => item !== null && typeof item === "object" && !Array.isArray(item));
    const sourced = evaluated.filter((item) => item.status === "VERIFIED" || (item.status === "SELF_REPORTED" && typeof item.quote === "string" && item.quote.trim())).length;
    const decided = decisions.reduce((sum, row) => sum + row._count, 0);
    const accepted = decisions.find(({ state }) => state === "ACCEPTED")?._count ?? 0;
    const metrics: Metric[] = [
      { id: 1, value: selfReported, unit: "hours", sample: null, basis: "Self-reported weekly hours from a survey or interview." },
      { id: 2, value: percent(attendance.complete, attendance.expected), unit: "%", sample: attendance.expected, basis: "Scheduled employee-days with check-in and check-out, excluding approved leave, weekends, and holidays." },
      { id: 3, value: median(leave.flatMap(({ createdAt, decidedAt }) => decidedAt && decidedAt >= createdAt ? [elapsed(decidedAt, createdAt, HOUR_MS)] : [])),
        unit: "hours", sample: leave.length, basis: "Median elapsed hours from request to decision." },
      { id: 4, value: median(responseTimes), unit: "days", sample: responseTimes.length, basis: "Median elapsed days from application to its first recorded stage change." },
      { id: 5, value: percent(onTime, handovers.length), unit: "%", sample: handovers.length, basis: "Handover tasks with successor acceptance and a recorded completion before the last working day." },
      { id: 6, value: median(stuck.map(({ stageChangedAt }) => elapsed(asOf, stageChangedAt, DAY_MS))),
        unit: "days", sample: stageRules.length ? stuck.length : null, basis: stageRules.length ? "Current snapshot of applications past their configured stage threshold." : "Stage-age thresholds are not configured." },
      { id: 7, value: percent(sourced, evaluated.length), unit: "%", sample: evaluated.length, basis: "Criteria with a sourced quote or verification, using each application’s latest evaluation in the period." },
      { id: 8, value: percent(accepted, decided), unit: "%", sample: decided, basis: "Accepted share of decided proposals created in the period." },
    ];
    return { from: fromDate, to: until.minus({ days: 1 }).toISODate()!, metrics, adminHours: selfReported, locale: actor.locale };
  }, { isolationLevel: "RepeatableRead", timeout: 15_000 });
}

export function impactCsv(report: Awaited<ReturnType<typeof impactReport>>) {
  const rows = report.metrics.map(({ id, value, unit, sample, basis }) =>
    [id, IMPACT_LABELS[id - 1], value === null ? null : Math.round(value * 100) / 100, unit, sample, basis, report.from, report.to]);
  return ["kpi,name,value,unit,sample,basis,from,to", ...rows.map((row) => row.map(csvCell).join(","))].join("\r\n");
}
