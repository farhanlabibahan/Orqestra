// Employee and account writes and reads (Plan 6.2, FR-M1-03/04/06, FR-M2). Owner: Person A.
// createEmployee keeps its Phase 0 signature (B's CSV importer calls it).
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { descendants, wouldCreateLoop } from "@/lib/org-tree";
import { assignableRoles, rolesFor, type RoleName } from "@/lib/roles";
import { db } from "@/server/db";
import { createLoginToken } from "@/server/auth-tokens";
import { emit } from "@/server/events";
import { requireRole } from "@/server/guard";
import { sendMail } from "@/server/mail";

export class EmployeeError extends Error {}

const Input = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address")),
  name: z.string().trim().min(2, "Enter the full name").max(120),
  title: z.string().trim().min(2, "Enter a job title").max(120),
  departmentId: z.string().optional(),
  managerId: z.string().optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a start date"),
  role: z.enum(["OWNER", "ADMIN", "MANAGER", "RECRUITER", "EMPLOYEE"]),
});
export type EmployeeInput = z.infer<typeof Input>;

/** Creates the account and the employee record together, and mails (or returns) an invite link. */
export async function createEmployee(input: EmployeeInput): Promise<{ id: string; inviteLink: string; emailed: boolean }> {
  const actor = await requireRole(...rolesFor("employees.manage"));
  const parsed = Input.safeParse(input);
  if (!parsed.success) throw new EmployeeError(parsed.error.issues[0]?.message ?? "Check the form.");
  const v = parsed.data;
  if (!assignableRoles(actor.role).includes(v.role)) throw new EmployeeError("You cannot give someone that role.");
  if (await db.user.findUnique({ where: { email: v.email }, select: { id: true } })) throw new EmployeeError("Someone with that email already exists.");
  if (v.managerId) {
    const mgr = await db.employee.findUnique({ where: { id: v.managerId }, select: { id: true } });
    if (!mgr) throw new EmployeeError("Choose a manager from the list.");
  }

  const emp = await db.$transaction((tx) => createEmployeeIn(tx, v));
  await emit(actor.id, "employee.created", "Employee", emp.id, { role: v.role });

  const { link } = await createLoginToken("INVITE", emp.userId);
  await emit(actor.id, "user.invited", "User", emp.userId);
  const mail = await sendMail(v.email, "You are invited to Orqestra", `Hello ${v.name},\n\nSet your password here (the link works for 72 hours):\n${link}\n`);
  return { id: emp.id, inviteLink: link, emailed: mail.sent };
}

/** Shared record creation for the interactive flow and authenticated bulk transactions. */
export async function createEmployeeIn(
  client: Pick<Prisma.TransactionClient, "user" | "employee">,
  input: EmployeeInput,
) {
  const v = Input.parse(input);
  const user = await client.user.create({ data: { email: v.email, name: v.name, role: v.role, active: true } });
  return client.employee.create({
    data: {
      userId: user.id,
      title: v.title,
      departmentId: v.departmentId || null,
      managerId: v.managerId || null,
      startDate: new Date(`${v.startDate}T00:00:00Z`),
    },
  });
}

/** Import identity and employment fields while preserving account roles and credentials. */
export async function updateImportedEmployeeIn(
  client: Pick<Prisma.TransactionClient, "user" | "employee">,
  id: string,
  input: { name: string; title: string; departmentId: string | null; managerId: string | null; startDate: string },
) {
  const record = await client.employee.update({
    where: { id },
    data: {
      title: input.title, departmentId: input.departmentId, managerId: input.managerId,
      startDate: new Date(`${input.startDate}T00:00:00Z`),
    },
    select: { userId: true },
  });
  await client.user.update({ where: { id: record.userId }, data: { name: input.name } });
}

const Update = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  departmentId: z.string().nullable().optional(),
  managerId: z.string().nullable().optional(),
  role: z.enum(["ADMIN", "MANAGER", "RECRUITER", "EMPLOYEE"]).optional(),
});

export async function updateEmployee(id: string, raw: z.input<typeof Update>): Promise<void> {
  const actor = await requireRole(...rolesFor("employees.manage"));
  const v = Update.parse(raw);
  const emp = await db.employee.findUnique({ where: { id }, include: { user: { select: { role: true } } } });
  if (!emp) throw new EmployeeError("That person was not found.");

  if (v.managerId !== undefined && v.managerId !== null) {
    const all = await db.employee.findMany({ select: { id: true, managerId: true } });
    const map = new Map(all.map((e) => [e.id, e.managerId]));
    if (wouldCreateLoop(id, v.managerId, (x) => map.get(x))) throw new EmployeeError("That would make a loop in the reporting line.");
  }
  if (v.role) {
    if (emp.user.role === "OWNER") throw new EmployeeError("The Owner role cannot be changed.");
    if (!assignableRoles(actor.role).includes(v.role)) throw new EmployeeError("You cannot give someone that role.");
  }
  await db.$transaction([
    db.employee.update({ where: { id }, data: { title: v.title, departmentId: v.departmentId, managerId: v.managerId } }),
    ...(v.role ? [db.user.update({ where: { id: emp.userId }, data: { role: v.role } })] : []),
  ]);
  await emit(actor.id, "employee.updated", "Employee", id, { fields: Object.keys(v) });
}

/** Deactivating blocks sign-in at once. The person's history is kept. The Owner can never be deactivated. */
export async function setActive(userId: string, active: boolean): Promise<void> {
  const actor = await requireRole(...rolesFor("users.deactivate"));
  const user = await db.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!user) throw new EmployeeError("That person was not found.");
  if (user.role === "OWNER") throw new EmployeeError("The Owner cannot be deactivated.");
  if (userId === actor.id) throw new EmployeeError("You cannot deactivate yourself.");
  await db.user.update({ where: { id: userId }, data: { active } });
  await emit(actor.id, active ? "user.reactivated" : "user.deactivated", "User", userId);
}

/** A new invite link for someone who has not set a password yet, or a reset link for someone who forgot it. */
export async function resendInvite(userId: string): Promise<{ link: string; emailed: boolean }> {
  const actor = await requireRole(...rolesFor("users.invite"));
  const user = await db.user.findUnique({ where: { id: userId }, select: { email: true, name: true, passwordHash: true } });
  if (!user) throw new EmployeeError("That person was not found.");
  const { link } = await createLoginToken(user.passwordHash ? "RESET" : "INVITE", userId);
  await emit(actor.id, user.passwordHash ? "user.reset_requested" : "user.invited", "User", userId);
  const mail = await sendMail(user.email, "Your Orqestra link", `Hello ${user.name},\n\nSet your password here:\n${link}\n`);
  return { link, emailed: mail.sent };
}

export type EmployeeRow = { id: string; userId: string; name: string; email: string; title: string; department: string | null; manager: string | null; role: RoleName; active: boolean; status: string; invited: boolean };

export const EMPLOYEE_PAGE_SIZE = 25;

const rowSelect = {
  id: true, userId: true, title: true, status: true, departmentId: true, managerId: true,
  user: { select: { name: true, email: true, role: true, active: true, passwordHash: true } },
  department: { select: { name: true } },
  manager: { select: { user: { select: { name: true } } } },
} as const;

type Raw = Awaited<ReturnType<typeof loadAll>>[number];
const loadAll = () => db.employee.findMany({ select: rowSelect, orderBy: { user: { name: "asc" } } });

function toRow(e: Raw): EmployeeRow {
  return {
    id: e.id, userId: e.userId, name: e.user.name, email: e.user.email, title: e.title,
    department: e.department?.name ?? null, manager: e.manager?.user.name ?? null,
    role: e.user.role as RoleName, active: e.user.active, status: e.status, invited: !e.user.passwordHash,
  };
}

/** Everyone the viewer may see: all staff for Owner/Admin, the reporting tree for a Manager. Columns are chosen explicitly, so no password data leaves this file. */
export async function listEmployees(): Promise<EmployeeRow[]> {
  const actor = await requireRole(...rolesFor("employees.list_reports"));
  const all = await loadAll();
  let visible = all;
  if (actor.role === "MANAGER") {
    const me = all.find((e) => e.userId === actor.id);
    const ids = me ? descendants(me.id, all) : new Set<string>();
    visible = all.filter((e) => ids.has(e.id));
  }
  return visible.map(toRow);
}

/** Search, department filter and paging over the rows the viewer may see (FR-M2-04, -05). */
export async function searchEmployees(f: { q?: string; departmentId?: string; page?: number }) {
  const all = await listEmployees();
  const deptName = f.departmentId ? (await db.department.findUnique({ where: { id: f.departmentId }, select: { name: true } }))?.name : undefined;
  const needle = (f.q ?? "").trim().toLowerCase();
  const rows = all.filter(
    (e) => (!deptName || e.department === deptName) && (!needle || [e.name, e.email, e.title, e.department ?? ""].some((v) => v.toLowerCase().includes(needle))),
  );
  const pages = Math.max(1, Math.ceil(rows.length / EMPLOYEE_PAGE_SIZE));
  const page = Math.min(Math.max(1, f.page ?? 1), pages);
  return { total: all.length, matched: rows.length, page, pages, rows: rows.slice((page - 1) * EMPLOYEE_PAGE_SIZE, page * EMPLOYEE_PAGE_SIZE) };
}

export async function getEmployee(id: string) {
  const rows = await listEmployees();
  return rows.find((r) => r.id === id) ?? null;
}

export async function listDepartments() {
  await requireRole(...rolesFor("employees.list_reports"));
  return db.department.findMany({ orderBy: { name: "asc" } });
}

export async function createDepartment(name: string): Promise<void> {
  const actor = await requireRole(...rolesFor("employees.manage"));
  const n = name.trim();
  if (n.length < 2) throw new EmployeeError("Enter a department name.");
  const d = await db.department.upsert({ where: { name: n }, update: {}, create: { name: n } });
  await emit(actor.id, "employee.updated", "Department", d.id, { created: n });
}
