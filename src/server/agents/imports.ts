import { createHash } from "node:crypto";
import { ApplicationStage, type Prisma } from "@prisma/client";
import { z } from "zod";
import { wouldCreateLoop } from "@/lib/org-tree";
import { rolesFor } from "@/lib/roles";
import { db } from "@/server/db";
import { requireRole } from "@/server/guard";
import { createEmployeeIn, updateImportedEmployeeIn } from "@/server/hr/employees";
import { createApplicationIn, updateImportedApplicationStageIn, upsertCandidateIn } from "@/server/hiring/applications";
import { csvCell, parseCsv } from "./csv";
import { openPayload, sealPayload } from "./signed-payload";

export const IMPORT_HEADERS = {
  employees: ["email", "name", "title", "department", "manager_email", "start_date"],
  candidates: ["email", "name", "job_title", "stage"],
} as const;
export type ImportKind = keyof typeof IMPORT_HEADERS;
export const MAX_IMPORT_BYTES = 512 * 1024;
const MAX_ROWS = 500;
const emailAddress = z.email();

export class ImportError extends Error {}
type PlanBase = { row: number; email: string; name: string; change: "create" | "update" };
export type EmployeeRow = PlanBase & {
  kind: "employees"; title: string; startDate: string; departmentId: string | null; managerEmail: string | null; employeeId: string | null;
  snapshot: { name: string; title: string; startDate: string; departmentId: string | null; managerEmail: string | null } | null;
};
export type CandidateRow = PlanBase & {
  kind: "candidates"; jobId: string; stage: ApplicationStage; applicationId: string | null; previousStage: ApplicationStage | null;
  previousName: string | null;
};
type ImportIssue = { row: number; reason: string };

function parseImport(kind: ImportKind, input: string) {
  if (Buffer.byteLength(input) > MAX_IMPORT_BYTES) throw new ImportError("Use a CSV file smaller than 512 KB.");
  let csv;
  try {
    csv = parseCsv(input);
  } catch (error) {
    throw new ImportError(error instanceof Error ? error.message : "Could not read this CSV.");
  }
  const [header, ...rows] = csv;
  const expected = IMPORT_HEADERS[kind];
  if (!header || header.length !== expected.length || !expected.every((column) => header.includes(column))) {
    throw new ImportError(`Use these column headers: ${expected.join(", ")}.`);
  }
  if (!rows.length || rows.length > MAX_ROWS) throw new ImportError("Include between 1 and 500 data rows.");
  return rows.map((cells, index) => ({
    row: index + 2,
    fields: cells.length === header.length ? Object.fromEntries(header.map((column, i) => [column, cells[i]])) : null,
  }));
}

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export async function planImport(client: Prisma.TransactionClient, kind: ImportKind, input: string) {
  const rows = parseImport(kind, input);
  const rejected: ImportIssue[] = [];
  const prepared: { row: number; email: string; name: string; fields: Record<string, string> }[] = [];
  for (const { row, fields } of rows) {
    const email = fields?.email.toLowerCase();
    if (!fields) rejected.push({ row, reason: "The number of fields does not match the header." });
    else if (!email || !emailAddress.safeParse(email).success) rejected.push({ row, reason: "Enter a valid email." });
    else if (fields.name.length < 2 || fields.name.length > 120) rejected.push({ row, reason: "Use a full name of 2–120 characters." });
    else prepared.push({ row, email, name: fields.name, fields });
  }
  const accepted: (EmployeeRow | CandidateRow)[] = [];
  const seen = new Set<string>();
  if (kind === "employees") {
    const [departments, users] = await Promise.all([
      client.department.findMany({ select: { id: true, name: true } }),
      client.user.findMany({ select: { email: true, name: true, employee: { select: { id: true, managerId: true, title: true, startDate: true, departmentId: true } } } }),
    ]);
    const departmentIds = new Map(departments.map(({ id, name }) => [name.toLowerCase(), id]));
    const byEmail = new Map(users.map((user) => [user.email.toLowerCase(), user]));
    const emailByEmployee = new Map(users.flatMap(({ email, employee }) => employee ? [[employee.id, email.toLowerCase()] as const] : []));
    for (const item of prepared) {
      const { fields, email, row, name } = item;
      const existing = byEmail.get(email);
      const department = departmentIds.get(fields.department.toLowerCase());
      const managerEmail = fields.manager_email.toLowerCase() || null;
      if (seen.has(email)) rejected.push({ row, reason: "This employee email appears more than once." });
      else if (existing && !existing.employee) rejected.push({ row, reason: "This email belongs to an account without an employee record." });
      else if (!validDate(fields.start_date)) rejected.push({ row, reason: "Use a valid start date in YYYY-MM-DD format." });
      else if (fields.title.length < 2 || fields.title.length > 120) rejected.push({ row, reason: "Use a job title of 2–120 characters." });
      else if (fields.department && !department) rejected.push({ row, reason: "The department does not exist." });
      else if (managerEmail && !emailAddress.safeParse(managerEmail).success) rejected.push({ row, reason: "Enter a valid manager email." });
      else accepted.push({
        kind, row, email, name, change: existing ? "update" : "create", title: fields.title, startDate: fields.start_date,
        departmentId: department ?? null, managerEmail, employeeId: existing?.employee?.id ?? null,
        snapshot: existing?.employee ? {
          name: existing.name, title: existing.employee.title, startDate: existing.employee.startDate.toISOString().slice(0, 10),
          departmentId: existing.employee.departmentId,
          managerEmail: existing.employee.managerId ? emailByEmployee.get(existing.employee.managerId) ?? null : null,
        } : null,
      });
      seen.add(email);
    }
    const employees = accepted as EmployeeRow[];
    const imported = new Map(employees.map((row) => [row.email, row]));
    const existingManager = (email: string) => {
      const id = byEmail.get(email)?.employee?.managerId;
      return id ? emailByEmployee.get(id) : null;
    };
    const bad = new Set<number>();
    for (const entry of employees) {
      if (wouldCreateLoop(entry.email, entry.managerEmail, (email) => imported.has(email) ? imported.get(email)!.managerEmail : existingManager(email))) {
        rejected.push({ row: entry.row, reason: "This manager assignment would create a reporting loop." });
        bad.add(entry.row);
      }
    }
    // If a new manager’s row is rejected, reject the reports that depend on it as well.
    let changed = true;
    while (changed) {
      changed = false;
      for (const entry of employees) {
        const manager = entry.managerEmail;
        if (!manager || bad.has(entry.row) || byEmail.get(manager)?.employee) continue;
        const importedManager = imported.get(manager);
        if (!importedManager || bad.has(importedManager.row)) {
          rejected.push({ row: entry.row, reason: "The manager does not exist in the directory or in a valid import row." });
          bad.add(entry.row);
          changed = true;
        }
      }
    }
    return finish(employees.filter(({ row }) => !bad.has(row)), rejected);
  }
  const [jobs, candidates] = await Promise.all([
    client.job.findMany({ select: { id: true, title: true } }),
    client.candidate.findMany({ where: { email: { in: prepared.map(({ email }) => email) } }, select: {
      email: true, name: true, applications: { select: { id: true, jobId: true, stage: true } },
    } }),
  ]);
  const jobsByTitle = Map.groupBy(jobs, ({ title }) => title.toLowerCase());
  const known = new Map(candidates.map((candidate) => [candidate.email, candidate]));
  const namesByEmail = new Map<string, string>();
  for (const { row, email, name, fields } of prepared) {
    const job = jobsByTitle.get(fields.job_title.toLowerCase());
    const stage = fields.stage.toUpperCase();
    if (!job || job.length !== 1) rejected.push({ row, reason: "Use a job title that matches exactly one job." });
    else if (!Object.hasOwn(ApplicationStage, stage)) rejected.push({ row, reason: "Use a valid application stage." });
    else {
      const key = `${email}:${job[0].id}`;
      if (seen.has(key)) rejected.push({ row, reason: "This candidate and job appear more than once." });
      else if (namesByEmail.has(email) && namesByEmail.get(email) !== name) {
        rejected.push({ row, reason: "Use the same name for all records with this candidate email." });
      }
      else {
        const candidate = known.get(email);
        const existing = candidate?.applications.find(({ jobId }) => jobId === job[0].id);
        accepted.push({ kind, row, email, name, jobId: job[0].id, stage: stage as ApplicationStage,
          change: existing ? "update" : "create", applicationId: existing?.id ?? null, previousStage: existing?.stage ?? null,
          previousName: candidate?.name ?? null });
        namesByEmail.set(email, name);
      }
      seen.add(key);
    }
  }
  return finish(accepted, rejected);
}

function finish(rows: (EmployeeRow | CandidateRow)[], rejected: ImportIssue[]) {
  const errors = [...rejected].sort((a, b) => a.row - b.row);
  return {
    rows,
    errors,
    counts: {
      create: rows.filter(({ change }) => change === "create").length,
      update: rows.filter(({ change }) => change === "update").length,
      reject: errors.length,
    },
    errorCsv: ["row,error", ...errors.map(({ row, reason }) => [row, reason].map(csvCell).join(","))].join("\r\n"),
  };
}

type ImportPlan = ReturnType<typeof finish>;
type ReviewedImport = { kind: ImportKind; input: string; digest: string; expiresAt: number };
const digestPlan = (plan: ImportPlan) => createHash("sha256").update(JSON.stringify(plan)).digest("hex");

export async function previewImport(kind: ImportKind, input: string) {
  const actor = await requireRole(...rolesFor("agents.manage"));
  if (!Object.hasOwn(IMPORT_HEADERS, kind)) throw new ImportError("Choose an import type.");
  const plan = await planImport(db, kind, input);
  const token = sealPayload("csv-import", actor.id, { kind, input, digest: digestPlan(plan), expiresAt: Date.now() + 15 * 60_000 });
  return { counts: plan.counts, errors: plan.errors, errorCsv: plan.errorCsv, token };
}

async function applyEmployees(tx: Prisma.TransactionClient, rows: EmployeeRow[], actorId: string) {
  const managerEmails = [...new Set(rows.flatMap(({ managerEmail }) => managerEmail ? [managerEmail] : []))];
  const existingManagers = await tx.user.findMany({
    where: { email: { in: managerEmails, mode: "insensitive" } },
    select: { email: true, employee: { select: { id: true } } },
  });
  const ids = new Map(existingManagers.flatMap(({ email, employee }) => employee ? [[email.toLowerCase(), employee.id] as const] : []));
  for (const row of rows) {
    if (row.employeeId) {
      ids.set(row.email, row.employeeId);
    } else {
      const created = await createEmployeeIn(tx, {
        email: row.email, name: row.name, title: row.title, startDate: row.startDate,
        departmentId: row.departmentId ?? undefined, role: "EMPLOYEE",
      });
      ids.set(row.email, created.id);
    }
  }
  const events: Prisma.EventCreateManyInput[] = [];
  for (const row of rows) {
    const id = ids.get(row.email)!;
    const managerId = row.managerEmail ? ids.get(row.managerEmail) : null;
    if (managerId === undefined) throw new ImportError("A manager changed after the preview. Preview the CSV again.");
    const before = row.snapshot;
    if (before && before.startDate === row.startDate && before.name === row.name && before.title === row.title &&
        before.departmentId === row.departmentId && before.managerEmail === row.managerEmail) continue;
    if (row.employeeId || managerId) await updateImportedEmployeeIn(tx, id, { ...row, managerId });
    events.push({ actorId, verb: row.change === "create" ? "employee.created" : "employee.updated",
      subjectType: "Employee", subjectId: id, meta: { source: "csv_import" } });
  }
  if (events.length) await tx.event.createMany({ data: events });
}

async function applyCandidates(tx: Prisma.TransactionClient, rows: CandidateRow[], actorId: string) {
  const now = new Date();
  const events: Prisma.EventCreateManyInput[] = [];
  for (const row of rows) {
    if (row.applicationId && row.previousStage === row.stage && row.previousName === row.name) continue;
    const candidate = await upsertCandidateIn(tx, { email: row.email, name: row.name, updateName: true });
    const application = await createApplicationIn(tx, { jobId: row.jobId, candidateId: candidate.id, source: "csv_import", stage: row.stage });
    if (row.applicationId && row.previousStage !== row.stage) {
      await updateImportedApplicationStageIn(tx, application.id, row.stage, now);
      events.push({ actorId, verb: "application.stage_changed", subjectType: "Application", subjectId: application.id,
        meta: { from: row.previousStage, to: row.stage, source: "csv_import" } });
    } else if (!row.applicationId) {
      events.push({ actorId, verb: "application.created", subjectType: "Application", subjectId: application.id,
        meta: { source: "csv_import" } });
    }
  }
  if (events.length) await tx.event.createMany({ data: events });
}

export async function applyImport(token: string) {
  const actor = await requireRole(...rolesFor("agents.manage"));
  const reviewed = openPayload<ReviewedImport>("csv-import", actor.id, token, MAX_IMPORT_BYTES * 4);
  if (!reviewed || reviewed.expiresAt < Date.now()) throw new ImportError("This preview has expired. Preview the CSV again.");
  return db.$transaction(async (tx) => {
    const current = await planImport(tx, reviewed.kind, reviewed.input);
    if (digestPlan(current) !== reviewed.digest) throw new ImportError("Records changed since the preview. Preview the CSV again.");
    if (!current.rows.length) throw new ImportError("The preview has no valid rows to import.");
    if (reviewed.kind === "employees") {
      await applyEmployees(tx, current.rows.filter((row): row is EmployeeRow => row.kind === "employees"), actor.id);
    } else {
      await applyCandidates(tx, current.rows.filter((row): row is CandidateRow => row.kind === "candidates"), actor.id);
    }
    return current.counts;
  }, { isolationLevel: "Serializable", timeout: 30_000 });
}
