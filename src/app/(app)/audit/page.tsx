import Link from "next/link";
import { connection } from "next/server";
import { NoAccess } from "@/components/ui/NoAccess";
import { allowed } from "@/server/page-access";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { AuditTabs } from "@/components/platform/AuditTabs";
import { fmtDateTime } from "@/lib/format";
import { listAudit } from "@/server/audit";

export const instant = false;

type SP = { verb?: string; actor?: string; from?: string; to?: string; page?: string };

export default async function AuditPage({ searchParams }: { searchParams: Promise<SP> }) {
  await connection();
  if (!(await allowed("audit.view"))) return <NoAccess />;
  const sp = await searchParams;
  const data = await listAudit({ verb: sp.verb, actor: sp.actor, from: sp.from, to: sp.to, page: Number(sp.page) || 1 });
  const qs = (page: number) => new URLSearchParams({ ...Object.fromEntries(Object.entries(sp).filter(([, v]) => v)), page: String(page) }).toString();
  const sel = "h-11 rounded-control border border-line bg-surface px-3 text-[15px] text-ink outline-none focus:border-brand";

  return (
    <div className="flex flex-col">
      <PageHeader title="Audit log" />
      <AuditTabs current="/audit" />
      <Card>
        <form className="mb-5 flex flex-wrap items-end gap-3">
          <select name="verb" defaultValue={sp.verb ?? ""} aria-label="Action" className={sel}><option value="">All actions</option>{data.verbs.map((v) => <option key={v} value={v}>{v}</option>)}</select>
          <select name="actor" defaultValue={sp.actor ?? ""} aria-label="Person" className={sel}><option value="">Everyone</option>{data.actors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
          <input name="from" type="date" defaultValue={sp.from} aria-label="From" className={sel} />
          <input name="to" type="date" defaultValue={sp.to} aria-label="To" className={sel} />
          <button type="submit" className="inline-flex h-11 items-center rounded-control border border-line px-4 text-[15px] text-ink hover:bg-tint">Filter</button>
        </form>
        {data.rows.length === 0 ? <p className="text-muted">Nothing matches those filters.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[15px]">
              <thead className="text-[13px] text-muted"><tr><th className="pb-2 font-medium">When</th><th className="pb-2 font-medium">Who</th><th className="pb-2 font-medium">Action</th><th className="hidden pb-2 font-medium md:table-cell">About</th></tr></thead>
              <tbody className="divide-y divide-line">
                {data.rows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 pr-3 tabular-nums text-muted">{fmtDateTime(r.at)}</td>
                    <td className="py-2.5 pr-3 text-ink">{r.actor}</td>
                    <td className="py-2.5 pr-3 font-mono text-[13px] text-ink">{r.verb}</td>
                    <td className="hidden py-2.5 text-muted md:table-cell">{r.subject}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-4 flex items-center justify-between text-[13px] text-muted">
          <span className="tabular-nums">{data.total} events · page {data.page} of {data.pages}</span>
          <span className="flex gap-4">
            {data.page > 1 ? <Link href={`/audit?${qs(data.page - 1)}`} className="text-brand-strong">Newer</Link> : null}
            {data.page < data.pages ? <Link href={`/audit?${qs(data.page + 1)}`} className="text-brand-strong">Older</Link> : null}
          </span>
        </div>
      </Card>
    </div>
  );
}
