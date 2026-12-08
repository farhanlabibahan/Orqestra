import { notFound } from "next/navigation";
import { connection } from "next/server";
import { NoAccess } from "@/components/ui/NoAccess";
import { allowed } from "@/server/page-access";
import { DayStatusChip } from "@/components/attendance/StatusChip";
import { AccountActions, EmployeeEditor } from "@/components/employees/EmployeeActions";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusPill } from "@/components/ui/Status";
import { fmtDate, fmtTime } from "@/lib/format";
import { assignableRoles, can } from "@/lib/roles";
import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { getHistory } from "@/server/hr/attendance";
import { getEmployee, listDepartments, listEmployees } from "@/server/hr/employees";
import { getPolicy } from "@/server/hr/policy";

export const instant = false;

export default async function EmployeePage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  if (!(await allowed("employees.list_reports"))) return <NoAccess />;
  const { id } = await params;
  const session = await auth();
  const emp = await getEmployee(id);
  if (!emp) notFound();
  const canManage = can("employees.manage", session?.user.role as never);
  const [policy, history, departments, people, raw] = await Promise.all([
    getPolicy(),
    getHistory(id, 14),
    listDepartments(),
    listEmployees(),
    db.employee.findUnique({ where: { id }, select: { departmentId: true, managerId: true, startDate: true } }),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={emp.name} description={`${emp.title}${emp.department ? ` · ${emp.department}` : ""}`} />
      <Card>
        <dl className="grid gap-4 text-[15px] sm:grid-cols-4">
          <div><dt className="text-[13px] text-muted">Email</dt><dd className="text-ink">{emp.email}</dd></div>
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

      <Card>
        <h2 className="mb-4 text-[17px] font-semibold text-ink">Last 14 days</h2>
        <ul className="divide-y divide-line">
          {history.map((d) => (
            <li key={d.date} className="flex items-center justify-between gap-3 py-2.5">
              <span className="text-ink">{fmtDate(d.date, policy.timezone)}</span>
              <span className="flex items-center gap-4">
                <span className="text-[13px] tabular-nums text-muted">{d.checkIn ? `${fmtTime(d.checkIn, policy.timezone)} – ${fmtTime(d.checkOut, policy.timezone)}` : ""}</span>
                <DayStatusChip status={d.status} />
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
