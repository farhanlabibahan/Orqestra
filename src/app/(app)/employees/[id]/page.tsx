import { notFound } from "next/navigation";
import { connection } from "next/server";
import { NoAccess } from "@/components/ui/NoAccess";
import { allowed } from "@/server/page-access";
import { MonthView } from "@/components/attendance/MonthView";
import { isMonth } from "@/lib/attendance-summary";
import { localDate } from "@/lib/hr-policy";
import { AccountActions, EmployeeEditor } from "@/components/employees/EmployeeActions";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusPill } from "@/components/ui/Status";
import { assignableRoles, can } from "@/lib/roles";
import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { getMonth } from "@/server/hr/attendance";
import { getEmployee, listDepartments, listEmployees } from "@/server/hr/employees";
import { getPolicy } from "@/server/hr/policy";

export const instant = false;

export default async function EmployeePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ month?: string; invite?: string }> }) {
  await connection();
  if (!(await allowed("employees.list_reports"))) return <NoAccess />;
  const { id } = await params;
  const sp = await searchParams;
  const session = await auth();
  const emp = await getEmployee(id);
  if (!emp) notFound();
  const canManage = can("employees.manage", session?.user.role as never);
  const policy = await getPolicy();
  const ym = isMonth(sp.month) ? sp.month : localDate(new Date(), policy).slice(0, 7);
  const [month, departments, people, raw] = await Promise.all([
    getMonth(id, ym),
    listDepartments(),
    listEmployees(),
    db.employee.findUnique({ where: { id }, select: { departmentId: true, managerId: true, startDate: true } }),
  ]);

  return (
    <div className="flex flex-col gap-6">
      {sp.invite && emp.invited ? (
        <div role="status" className="rounded-card border border-line bg-tint p-4 text-ink">
          {emp.name} is set up as an administrator. Use <span className="font-medium">Send invite again</span> under Account to get their link to choose a password.
        </div>
      ) : null}
      <PageHeader title={emp.name} description={`${emp.title}${emp.department ? ` · ${emp.department}` : ""}`} />
      <Card>
        <dl className="grid gap-4 text-[15px] sm:grid-cols-[minmax(0,1.8fr)_repeat(3,minmax(0,1fr))]">
          <div><dt className="text-[13px] text-muted">Email</dt><dd className="break-words text-ink">{emp.email}</dd></div>
          <div><dt className="text-[13px] text-muted">Manager</dt><dd className="text-ink">{emp.manager ?? "–"}</dd></div>
          <div><dt className="text-[13px] text-muted">Role</dt><dd className="text-ink">{emp.role.charAt(0) + emp.role.slice(1).toLowerCase()}</dd></div>
          <div><dt className="text-[13px] text-muted">Status</dt><dd>{!emp.active ? <StatusPill tone="danger">Deactivated</StatusPill> : emp.invited ? <StatusPill tone="warning">Invited</StatusPill> : <StatusPill tone="success">Active</StatusPill>}</dd></div>
        </dl>
      </Card>

      {canManage ? (
        <>
          <Card>
            <h2 className="mb-4 text-[17px] font-semibold text-ink">Details</h2>
            <EmployeeEditor
              id={id} title={emp.title} departmentId={raw?.departmentId ?? ""} managerId={raw?.managerId ?? ""} role={emp.role} isOwner={emp.role === "OWNER"}
              departments={departments.map((d) => ({ id: d.id, label: d.name }))}
              managers={people.filter((p) => p.id !== id).map((p) => ({ id: p.id, label: p.name }))}
              roles={assignableRoles(session?.user.role as never)}
            />
          </Card>
          <Card>
            <h2 className="mb-4 text-[17px] font-semibold text-ink">Account</h2>
            <AccountActions userId={emp.userId} employeeId={id} active={emp.active} invited={emp.invited} isOwner={emp.role === "OWNER"} isSelf={emp.userId === session?.user.id} />
          </Card>
        </>
      ) : null}

      <MonthView ym={ym} base={`/employees/${id}`} lines={month.lines} summary={month.summary} tz={policy.timezone} />
    </div>
  );
}
