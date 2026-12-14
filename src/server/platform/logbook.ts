import "server-only";
import { randomUUID } from "node:crypto";
import { rolesFor } from "@/lib/roles";
import { getSignedInUser } from "@/server/current-user";
import { db, dbForWorkspace } from "@/server/db";
import { Forbidden } from "@/server/guard";

export const LOGBOOK_SUBJECT_TYPE = "Logbook";

export const LOGBOOK_SUBSYSTEMS = {
  provisioning: "Provisioning",
  invite: "Invite delivery",
  activation: "Activation",
  auth: "Authentication",
  agent: "Agent jobs",
  integration: "Integrations",
  database: "Database operations",
} as const;

export const LOGBOOK_SEVERITIES = { info: "Info", warning: "Warning", error: "Error" } as const;

type Subsystem = keyof typeof LOGBOOK_SUBSYSTEMS;
type Severity = keyof typeof LOGBOOK_SEVERITIES;
type EventDetails = { subsystem: Subsystem; severity: Severity; outcome: "Succeeded" | "Failed" | "Denied" };

const eventDetails = {
  "provisioning.account_created": { subsystem: "provisioning", severity: "info", outcome: "Succeeded" },
  "provisioning.account_failed": { subsystem: "provisioning", severity: "error", outcome: "Failed" },
  "invite.delivered": { subsystem: "invite", severity: "info", outcome: "Succeeded" },
  "invite.delivery_failed": { subsystem: "invite", severity: "error", outcome: "Failed" },
  "activation.completed": { subsystem: "activation", severity: "info", outcome: "Succeeded" },
  "activation.failed": { subsystem: "activation", severity: "warning", outcome: "Denied" },
  "auth.sign_in_succeeded": { subsystem: "auth", severity: "info", outcome: "Succeeded" },
  "auth.sign_in_denied": { subsystem: "auth", severity: "warning", outcome: "Denied" },
  "auth.sign_in_failed": { subsystem: "auth", severity: "error", outcome: "Failed" },
  "agent.job_failed": { subsystem: "agent", severity: "error", outcome: "Failed" },
  "integration.operation_failed": { subsystem: "integration", severity: "error", outcome: "Failed" },
  "database.operation_failed": { subsystem: "database", severity: "error", outcome: "Failed" },
} as const satisfies Record<string, EventDetails>;

export type LogbookCode = keyof typeof eventDetails;

function isCode(value: unknown): value is LogbookCode {
  return typeof value === "string" && Object.hasOwn(eventDetails, value);
}

function eventVerb(code: LogbookCode) {
  return `logbook.${code}`;
}

/** Server-only, for trusted producers. Pass a code, never an error or arbitrary context.
 * Return the safe reference for an error screen, or null if diagnostics could not be saved.
 * No audit emission or webhook delivery: diagnostic events are not business activity.
 */
export async function recordLogbookEvent(code: LogbookCode): Promise<string | null> {
  if (!isCode(code)) return null;
  try {
    const reference = `LB-${randomUUID()}`;
    await db.event.create({
      data: { verb: eventVerb(code), subjectType: LOGBOOK_SUBJECT_TYPE, subjectId: reference },
      select: { id: true },
    });
    return reference;
  } catch {
    return null;
  }
}

export const LOGBOOK_RETENTION_DAYS = 30;
const PAGE_SIZE = 50;
const MAX_PAGES = 100;
const DAY_MS = 86_400_000;
const codes = Object.keys(eventDetails).filter(isCode);
const verbPrefix = "logbook.";
const refPattern = /^LB-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

type FilterKey = "subsystem" | "severity" | "reference" | "from" | "to" | "page";
export type LogbookSearchParams = Partial<Record<FilterKey, string | string[]>>;
type Filters = {
  subsystem?: Subsystem;
  severity?: Severity;
  reference?: string;
  from?: string;
  to?: string;
};
type LogbookRow = EventDetails & { at: string; code: LogbookCode; reference: string };
type LogbookPage = {
  rows: LogbookRow[];
  filters: Filters;
  page: number;
  hasOlder: boolean;
  invalid: boolean;
};

function isReference(value: string) {
  return value.length === 39 && refPattern.test(value);
}

function isMember<T extends object>(obj: T, key: unknown): key is keyof T {
  return typeof key === "string" && Object.hasOwn(obj, key);
}

function utcDate(value: unknown): number | undefined {
  if (typeof value !== "string" || value.length !== 10 || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
  const ms = Date.parse(`${value}T00:00:00.000Z`);
  if (Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value) return ms;
}

function retentionCutoff(now: Date) {
  return now.getTime() - LOGBOOK_RETENTION_DAYS * DAY_MS;
}

/** Trusted maintenance job only. Schedule in each workspace; never invoke from a page or action. */
export async function pruneLogbook(now = new Date()): Promise<number> {
  const { count } = await db.event.deleteMany({
    where: { subjectType: LOGBOOK_SUBJECT_TYPE, at: { lt: new Date(retentionCutoff(now)) } },
    limit: 1000,
  });
  return count;
}

/** Authorize before querying and pin the database to the verified session workspace. */
export async function listLogbook(input: LogbookSearchParams, now = new Date()): Promise<LogbookPage> {
  const roles = rolesFor("logbook.view");
  const viewer = await getSignedInUser();
  if (!viewer) throw new Forbidden("signed out");
  if (viewer.role !== "SUPER_ADMIN" || !roles.includes(viewer.role)) throw new Forbidden("role");

  const { subsystem, severity, reference, from, to, page: rawPage } = input;
  const fromMs = utcDate(from);
  const toMs = utcDate(to);
  const normalizedRef = typeof reference === "string" && reference.length <= 64
    ? reference.trim().toLowerCase().replace(/^lb-/, "LB-") : "";
  const page = typeof rawPage === "string" && rawPage.length <= 3 && /^[1-9]\d*$/.test(rawPage)
    ? Number(rawPage) : rawPage === undefined || rawPage === "" ? 1 : NaN;
  const invalid = Boolean(
    (subsystem && !isMember(LOGBOOK_SUBSYSTEMS, subsystem)) ||
    (severity && !isMember(LOGBOOK_SEVERITIES, severity)) ||
    (reference && !isReference(normalizedRef)) ||
    (from && fromMs === undefined) || (to && toMs === undefined) ||
    (fromMs !== undefined && toMs !== undefined && fromMs > toMs) ||
    !Number.isInteger(page) || page > MAX_PAGES,
  );
  const filters: Filters = {
    subsystem: isMember(LOGBOOK_SUBSYSTEMS, subsystem) ? subsystem : undefined,
    severity: isMember(LOGBOOK_SEVERITIES, severity) ? severity : undefined,
    reference: isReference(normalizedRef) ? normalizedRef : undefined,
    from: fromMs === undefined ? undefined : from as string,
    to: toMs === undefined ? undefined : to as string,
  };
  if (invalid) return { rows: [], filters, page: 1, hasOlder: false, invalid };

  const oldest = Math.max(retentionCutoff(now), fromMs ?? -Infinity);
  const end = toMs === undefined ? undefined : toMs + DAY_MS;
  const verbs = codes.filter((code) => {
    const detail = eventDetails[code];
    return (!filters.subsystem || filters.subsystem === detail.subsystem) &&
      (!filters.severity || filters.severity === detail.severity);
  }).map(eventVerb);
  if (!verbs.length || oldest > now.getTime() || (end !== undefined && end <= oldest)) {
    return { rows: [], filters, page, hasOlder: false, invalid };
  }

  const found = await dbForWorkspace(viewer.workspace).event.findMany({
    where: {
      subjectType: LOGBOOK_SUBJECT_TYPE,
      ...(filters.reference ? { subjectId: filters.reference } : {}),
      verb: { in: verbs },
      at: { gte: new Date(oldest), lte: now, ...(end !== undefined ? { lt: new Date(end) } : {}) },
    },
    orderBy: [{ at: "desc" }, { id: "desc" }],
    select: { at: true, verb: true, subjectId: true },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE + 1,
  });
  const rows: LogbookRow[] = [];
  for (const row of found.slice(0, PAGE_SIZE)) {
    if (!row.verb.startsWith(verbPrefix) || !isReference(row.subjectId)) continue;
    const code = row.verb.slice(verbPrefix.length);
    if (isCode(code)) rows.push({ at: row.at.toISOString(), code, reference: row.subjectId, ...eventDetails[code] });
  }
  return { rows, filters, page, hasOlder: page < MAX_PAGES && found.length > PAGE_SIZE, invalid };
}
