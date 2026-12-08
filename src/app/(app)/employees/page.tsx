import { UserPlus } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { NoAccess } from "@/components/ui/NoAccess";
import { allowed } from "@/server/page-access";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusPill } from "@/components/ui/Status";
import { can } from "@/lib/roles";
import { auth } from "@/server/auth";
import { listEmployees } from "@/server/hr/employees";

export const instant = false;

export default async function EmployeesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await connection();
  if (!(await allowed("employees.list_reports"))) return <NoAccess />;
  const { q = "" } = await searchParams;
  const session = await auth();
  const canManage = can("employees.manage", session?.user.role as never);
  const all = await listEmployees();
  const needle = q.trim().toLowerCase();
  const rows = needle ? all.filter((e) => [e.name, e.email, e.title, e.department ?? ""].some((v) => v.toLowerCase().includes(needle))) : all;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader title="Employees" />
        {canManage ? (
          <Link href="/employees/new" className="inline-flex h-10 items-center gap-2 rounded-control bg-action px-4 text-[15px] font-medium text-on-action hover:bg-[#4d392c]">
            <UserPlus size={16} aria-hidden /> Add employee
          </Link>
        ) : null}
      </div>
      <Card>
        <form className="mb-4">
          <input name="q" defaultValue={q} placeholder="Search by name, title or department" aria-label="Search employees" className="h-11 w-full max-w-[420px] rounded-control border border-line bg-surface px-3 text-[15px] outline-none focus:border-brand" />
        </form>
        {rows.length === 0 ? (
          <p className="text-muted">{all.length === 0 ? "No employees yet." : "No one matches that search."}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[15px]">
              <thead className="text-[13px] text-muted">
                <tr><th className="pb-2 font-medium">Name</th><th className="pb-2 font-medium">Title</th><th className="hidden pb-2 font-medium md:table-cell">Department</th><th className="hidden pb-2 font-medium lg:table-cell">Manager</th><th className="pb-2 font-medium">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((e) => (
                  <tr key={e.id} className="hover:bg-tint/60">
                    <td className="py-2.5 pr-3"><Link href={`/employees/${e.id}`} className="text-ink hover:text-brand-strong">{e.name}</Link><p className="text-[13px] text-muted">{e.email}</p></td>
                    <td className="py-2.5 pr-3 text-ink">{e.title}</td>
                    <td className="hidden py-2.5 pr-3 text-muted md:table-cell">{e.department ?? "–"}</td>
                    <td className="hidden py-2.5 pr-3 text-muted lg:table-cell">{e.manager ?? "–"}</td>
                    <td className="py-2.5">{!e.active ? <StatusPill tone="danger">Deactivated</StatusPill> : e.invited ? <StatusPill tone="warning">Invited</StatusPill> : e.status === "ON_NOTICE" ? <StatusPill tone="warning">On notice</StatusPill> : <StatusPill tone="success">Active</StatusPill>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-4 text-[13px] text-muted tabular-nums">{rows.length} of {all.length}</p>
      </Card>
    </div>
  );
}
