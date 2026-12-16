import Link from "next/link";
import { Briefcase, Plus } from "lucide-react";
import { connection } from "next/server";
import { Card } from "@/components/ui/Card";
import { ScrollableTable } from "@/components/ui/ScrollableTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { linkButtonCls } from "@/components/hiring/fields";
import { JobStatusPill } from "@/components/hiring/StageChip";
import { orRedirect } from "@/server/hiring/access";
import { formatDhaka } from "@/server/hiring/format";
import { listJobs, WORK_MODE_LABEL } from "@/server/hiring/jobs";
import { KanbanBoard, KanbanSort } from "@/components/hiring/KanbanBoard";
import { getSignedInUser } from "@/server/current-user";
import { BOARD_ROLES, getBoard, sortKeyOf } from "@/server/hiring/pipeline";
import { getT } from "@/server/i18n";

export const instant = false;

export default async function Page({ searchParams }: { searchParams?: Promise<{ sort?: string; job?: string }> } = {}) {
  await connection();
  const t = await getT();
  const jobs = await orRedirect(() => listJobs());
  // Issue #25: every application on one pipeline board, for HR Admins and the Super Admin.
  const sp = (await searchParams) ?? {};
  const sort = sortKeyOf(sp.sort);
  const role = (await getSignedInUser())?.role;
  const showPipeline = !!role && (BOARD_ROLES as readonly string[]).includes(role) && jobs.length > 0;
  const jobFilter = jobs.some((j) => j.id === sp.job) ? sp.job! : null;
  const columns = showPipeline ? await orRedirect(() => getBoard(jobFilter, sort)) : null;
  const total = columns ? Object.values(columns).reduce((n, c) => n + c.length, 0) : 0;
  const base = jobFilter ? `/hiring?job=${encodeURIComponent(jobFilter)}` : "/hiring";

  return (
    <div>
      <PageHeader title="Hiring" />
      <div className="mb-4 flex justify-end">
        <Link href="/hiring/jobs/new" className={linkButtonCls}>
          <Plus size={16} aria-hidden /> New job
        </Link>
      </div>
      {columns ? (
        <Card className="mb-6">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[18px] font-semibold text-ink">Pipeline ({total})</h2>
            <form method="get" className="flex flex-wrap items-center gap-2">
              <label htmlFor="pipeline-job" className="text-[13px] text-muted">Job</label>
              <select id="pipeline-job" name="job" defaultValue={jobFilter ?? ""} className="h-10 rounded-control border border-line bg-surface px-3 text-[14px] text-ink">
                <option value="">All jobs</option>
                {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
              </select>
              {sp.sort ? <input type="hidden" name="sort" value={sort} /> : null}
              <button type="submit" className="h-10 rounded-control border border-line px-3 text-[14px] text-ink hover:bg-tint">Show</button>
            </form>
          </div>
          <p className="mb-4 text-[14px] text-muted">
            Move a candidate with the menu on their card (rejecting asks for a reason). Open a card for the evidence check, interviews, scorecards and the offer.
          </p>
          {total === 0 ? <p className="py-6 text-center text-ink">No applications yet.</p> : (
            <>
              <div className="mb-3"><KanbanSort base={base} sort={sort} /></div>
              <KanbanBoard jobId={jobFilter ?? ""} columns={columns} canMove />
            </>
          )}
        </Card>
      ) : null}
      {jobs.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 py-12 text-center">
          <Briefcase size={28} className="text-muted" aria-hidden />
          <p className="text-ink">No jobs yet.</p>
          <Link href="/hiring/jobs/new" className="text-brand-strong underline">Create the first job</Link>
        </Card>
      ) : (
        <Card className="p-0">
          <ScrollableTable label={t("table.jobs")} hint={t("table.scroll_hint")}>
          <table className="w-full text-left text-[15px]">
            <thead>
              <tr className="border-b border-line text-[13px] text-muted">
                <th className="px-6 py-3 font-medium">Job</th>
                <th className="px-3 py-3 font-medium">Status</th>
                <th className="px-3 py-3 font-medium">Work mode</th>
                <th className="px-3 py-3 text-right font-medium">Applications</th>
                <th className="px-6 py-3 text-right font-medium">Created</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((j) => (
                <tr key={j.id} className="border-b border-line last:border-0 hover:bg-tint">
                  <td className="px-6 py-3">
                    <Link href={`/hiring/jobs/${j.id}`} className="font-medium text-ink hover:underline">{j.title}</Link>
                    {j.department ? <div className="text-[13px] text-muted">{j.department}</div> : null}
                  </td>
                  <td className="px-3 py-3"><JobStatusPill status={j.status} /></td>
                  <td className="px-3 py-3 text-ink">{WORK_MODE_LABEL[j.workMode as keyof typeof WORK_MODE_LABEL] ?? j.workMode}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-ink">{j._count.applications}</td>
                  <td className="px-6 py-3 text-right text-muted">{formatDhaka(j.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </ScrollableTable>
        </Card>
      )}
    </div>
  );
}
