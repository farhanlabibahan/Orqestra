import { DateTime } from "luxon";
import type { Prisma } from "@prisma/client";
import { addWorkingDays, type Policy } from "@/lib/hr-policy";
import type { AgentSpec } from "@/lib/agent-spec";
import { CATALOG, checkSpec, type CatalogField } from "./catalog";

type Condition = AgentSpec["conditions"][number];
type Where = {
  AND: Record<string, unknown>[];
};

export type SubjectRow = { id: string } & Record<string, unknown>;

export type SubjectSelect = {
  [field: string]: true | { select: SubjectSelect };
};

function wherePath(path: string, value: unknown): Record<string, unknown> {
  const [column, ...relations] = path.split(".").reverse();
  return relations.reduce<Record<string, unknown>>((nested, relation) => ({ [relation]: nested }), { [column]: value });
}

function calendarDate(day: DateTime) {
  return new Date(`${day.toISODate()}T00:00:00.000Z`);
}

function conditionValue(
  { op, value }: Condition,
  field: CatalogField,
  now: DateTime,
  policy: Policy,
  holidays: Set<string>,
) {
  switch (op) {
    case "eq": return value;
    case "neq": return { not: value };
    case "lt":
    case "lte":
    case "gt":
    case "gte":
    case "in": return { [op]: value };
    case "is_null": return null;
    case "not_null": return { not: null };
    case "older_than_days": {
      const cutoff = field.calendarDate
        ? calendarDate(now.minus({ days: Number(value) }))
        : new Date(now.toMillis() - Number(value) * 86_400_000);
      return { lt: cutoff };
    }
    case "is_today":
      if (field.calendarDate) return calendarDate(now);
      return { gte: now.startOf("day").toJSDate(), lt: now.plus({ days: 1 }).startOf("day").toJSDate() };
    case "due_within_working_days": {
      const lastDay = addWorkingDays(now.toISODate()!, Number(value), policy, holidays);
      const end = DateTime.fromISO(lastDay, { zone: policy.timezone });
      if (field.calendarDate) return { gte: calendarDate(now), lte: calendarDate(end) };
      return { gte: now.startOf("day").toJSDate(), lt: end.plus({ days: 1 }).toJSDate() };
    }
  }
}

/** Recheck persisted or compiled specs before translating any path into a query. */
export function buildWhere(input: unknown, policy: Policy, holidays: Set<string>, instant: Date): Where {
  const { spec, errors } = checkSpec(input);
  if (!spec) throw new Error(errors.join(" "));

  const now = DateTime.fromJSDate(instant, { zone: policy.timezone });
  if (!now.isValid) throw new Error("The agent requires a valid organisation time zone and run time.");

  const source = CATALOG[spec.source];
  const AND = spec.conditions.map((condition) => {
    const field = source.fields[condition.field];
    return wherePath(field.column, conditionValue(condition, field, now, policy, holidays));
  });
  const departments = spec.scope?.departmentIds;
  if (departments?.length && source.employeePath) {
    AND.push(wherePath(`${source.employeePath}.departmentId`, { in: departments }));
  }
  return { AND };
}

export async function matchingSubjects(
  client: Prisma.TransactionClient,
  source: AgentSpec["source"],
  where: Where,
  select: SubjectSelect & { id: true },
  take?: number,
): Promise<SubjectRow[]> {
  const args = { where, select, take, orderBy: { id: "asc" } } as const;
  const readers = {
    attendance: () => client.attendance.findMany(args),
    leaveRequest: () => client.leaveRequest.findMany(args),
    exitTask: () => client.exitTask.findMany(args),
    application: () => client.application.findMany(args),
  };
  const rows: Record<string, unknown>[] = await readers[CATALOG[source].model]();
  return rows.map((row) => {
    if (typeof row.id !== "string") throw new Error("The agent query did not return a subject ID.");
    return { ...row, id: row.id };
  });
}

export function countMatchingSubjects(client: Prisma.TransactionClient, source: AgentSpec["source"], where: Where) {
  switch (CATALOG[source].model) {
    case "attendance": return client.attendance.count({ where });
    case "leaveRequest": return client.leaveRequest.count({ where });
    case "exitTask": return client.exitTask.count({ where });
    case "application": return client.application.count({ where });
  }
}

/** Read only IDs for evaluation comparisons and use the same filter as the executor. */
export async function matchingSubjectIds(client: Prisma.TransactionClient, source: AgentSpec["source"], where: Where) {
  return (await matchingSubjects(client, source, where, { id: true })).map(({ id }) => id);
}
