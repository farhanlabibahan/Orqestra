// Issue #21: employee import and export for the Super Admin (Settings → Database).
// Export: one CSV of everyone (no passwords, tokens or personal notes). Import: one CSV of new people;
// each row goes through createEmployee, so it gets the same checks, audit entry and activation link
// as an account issued by hand. Existing emails are skipped, never overwritten.
import { parseCsv, toCsv } from "@/lib/csv";
import { db } from "@/server/db";
import { emit } from "@/server/events";
import { requireRole } from "@/server/guard";
import { createEmployee, EmployeeError } from "@/server/hr/employees";
import { createDepartment, DepartmentError } from "@/server/hr/departments";

export const EXPORT_COLUMNS = ["name", "email", "title", "department", "manager_email", "role", "start_date", "status"] as const;
export const IMPORT_COLUMNS = ["name", "email", "title", "department", "role", "start_date", "onboarding_email"] as const;
export const IMPORT_MAX_ROWS = 200;

export class TransferError extends Error {}

export async function exportEmployeesCsv(): Promise<{ csv: string; rows: number }> {
  const actor = await requireRole("SUPER_ADMIN");
  const people = await db.employee.findMany({
    orderBy: { user: { name: "asc" } },
    select: {
      title: true, startDate: true, status: true,
      user: { select: { name: true, email: true, role: true, active: true, onboardingPending: true } },
      department: { select: { name: true } },
      manager: { select: { user: { select: { email: true } } } },
    },
  });
  const rows = people.map((p) => [
    p.user.name, p.user.email, p.title, p.department?.name ?? "", p.manager?.user.email ?? "", p.user.role,
    p.startDate.toISOString().slice(0, 10),
    !p.user.active && !p.user.onboardingPending ? "DEACTIVATED" : p.user.onboardingPending ? "INVITED" : p.status,
  ]);
  const org = await db.organisation.findFirst({ select: { id: true } });
  await emit(actor.id, "data.exported", "Organisation", org?.id ?? "organisation", { kind: "employees.csv", rows: rows.length });
  return { csv: toCsv([[...EXPORT_COLUMNS], ...rows]), rows: rows.length };
}

export type ImportRowResult = { line: number; email: string; status: "created" | "skipped" | "failed"; message?: string; link?: string };

export async function importEmployeesCsv(text: string, opts: { createDepartments: boolean }): Promise<ImportRowResult[]> {
  await requireRole("SUPER_ADMIN");
  const rows = parseCsv(text);
  if (rows.length < 2) throw new TransferError("The file has no rows. Use the template: a header line, then one person per line.");
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const col = Object.fromEntries(IMPORT_COLUMNS.map((c) => [c, header.indexOf(c)])) as Record<(typeof IMPORT_COLUMNS)[number], number>;
  const missing = (["name", "email", "title", "start_date"] as const).filter((c) => col[c] < 0);
  if (missing.length) throw new TransferError(`The header is missing: ${missing.join(", ")}.`);
  if (rows.length - 1 > IMPORT_MAX_ROWS) throw new TransferError(`Import at most ${IMPORT_MAX_ROWS} people at a time.`);

  const departments = new Map((await db.department.findMany({ where: { mergedIntoId: null }, select: { id: true, name: true } }))
    .map((d) => [d.name.toLowerCase(), d.id]));
  const results: ImportRowResult[] = [];
  for (const [i, row] of rows.slice(1).entries()) {
    const get = (c: (typeof IMPORT_COLUMNS)[number]) => (col[c] >= 0 ? (row[col[c]] ?? "").trim() : "");
    const email = get("email").toLowerCase();
    const line = i + 2;
    try {
      if (await db.user.findUnique({ where: { email }, select: { id: true } })) {
        results.push({ line, email, status: "skipped", message: "Already has an account." });
        continue;
      }
      let departmentId: string | undefined;
      const deptName = get("department");
      if (deptName) {
        departmentId = departments.get(deptName.toLowerCase());
        if (!departmentId) {
          if (!opts.createDepartments) throw new EmployeeError(`No department called "${deptName}".`);
          const created = await createDepartment(deptName);
          departments.set(created.name.toLowerCase(), created.id);
          departmentId = created.id;
        }
      }
      const role = (get("role") || "EMPLOYEE").toUpperCase().replace(/\s+/g, "_");
      const r = await createEmployee({
        name: get("name"), email, title: get("title"), startDate: get("start_date"),
        role: (role === "HR_ADMIN" ? "ADMIN" : role) as "EMPLOYEE" | "ADMIN",
        departmentId, onboardingEmail: (get("onboarding_email") || email).toLowerCase(),
        // The Super Admin confirms both for the whole file on the import form.
        onboardingContactConfirmed: true, mailboxConfirmed: true,
      });
      results.push({ line, email, status: "created", ...(r.emailed ? { message: "Activation email sent." } : { link: r.link, message: r.error }) });
    } catch (error) {
      if (error instanceof EmployeeError || error instanceof DepartmentError) results.push({ line, email, status: "failed", message: error.message });
      else throw error;
    }
  }
  return results;
}
