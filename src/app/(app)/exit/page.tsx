import { UserMinus } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { ExitStateChip, WarningChip } from "@/components/exit/Chips";
import { Card } from "@/components/ui/Card";
import { NoAccess } from "@/components/ui/NoAccess";
import { PageHeader } from "@/components/ui/PageHeader";
import { REASONS } from "@/lib/exit-rules";
import { fmtDate } from "@/lib/format";
import { can } from "@/lib/roles";
import { auth } from "@/server/auth";
import { listExitCases } from "@/server/hr/exit";
import { allowed } from "@/server/page-access";

export const instant = false;

const FILTERS = [{ key: "", label: "All" }, { key: "OPEN", label: "Open" }, { key: "DONE", label: "Closed" }] as const;

export default async function ExitPage({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  await connection();
  if (!(await allowed("exit.view"))) return <NoAccess />;
  const { state = "" } = await searchParams;
  const session = await auth();
  const canManage = can("exit.manage", session?.user.role as never);
  const isStaff = canManage || session?.user.role === "MANAGER";
  const cases = await listExitCases(state === "OPEN" || state === "DONE" ? { state } : undefined);
  const reason = (c: string) => REASONS.find((r) => r.code === c)?.label ?? c;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader title={isStaff ? "Exit cases" : "My exit tasks"} />
        {canManage ? (
          <Link href="/exit/new" className="inline-flex h-10 items-center gap-2 rounded-control bg-action px-4 text-[15px] font-medium text-on-action hover:bg-action-hover">
            <UserMinus size={16} aria-hidden /> Open exit case
          </Link>
        ) : null}
      </div>
      <Card>
        {isStaff ? (
          <nav className="mb-4 flex gap-2" aria-label="Filter by state">
            {FILTERS.map((f) => (
              <Link
                key={f.key}
                href={f.key ? `/exit?state=${f.key}` : "/exit"}
                aria-current={state === f.key ? "page" : undefined}
                className={`inline-flex h-9 items-center rounded-full border px-3.5 text-[14px] ${state === f.key ? "border-brand bg-tint text-brand-strong" : "border-line text-ink hover:bg-tint"}`}
              >
                {f.label}
              </Link>
            ))}
          </nav>
        ) : null}
        {cases.length === 0 ? (
          <p className="text-muted">{isStaff ? "No exit cases." : "Nothing is assigned to you."}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[15px]">
              <thead className="text-[13px] text-muted">
                <tr>
                  <th className="pb-2 font-medium">Person</th>
                  <th className="pb-2 font-medium">Last working day</th>
                  <th className="hidden pb-2 font-medium md:table-cell">Reason</th>
                  <th className="pb-2 font-medium">{isStaff ? "Tasks done" : "My tasks done"}</th>
                  <th className="pb-2 font-medium">State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {cases.map((c) => (
                  <tr key={c.id} className="hover:bg-tint/60">
                    <td className="py-2.5 pr-3"><Link href={`/exit/${c.id}`} className="text-ink hover:text-brand-strong">{c.name}</Link><p className="text-[13px] text-muted">{c.title}</p></td>
                    <td className="py-2.5 pr-3 text-ink">{fmtDate(c.lastWorkingDay)}</td>
                    <td className="hidden py-2.5 pr-3 text-muted md:table-cell">{reason(c.reasonCode)}</td>
                    <td className="py-2.5 pr-3 tabular-nums text-ink">{c.done} of {c.total}</td>
                    <td className="py-2.5"><span className="flex flex-wrap gap-2"><ExitStateChip state={c.state} />{c.warning.warn ? <WarningChip /> : null}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
