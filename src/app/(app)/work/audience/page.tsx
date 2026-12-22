import { StageChip } from "@/components/hiring/StageChip";
import Link from "next/link";
import { connection } from "next/server";
import { NoAccess } from "@/components/ui/NoAccess";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { ScrollableTable } from "@/components/ui/ScrollableTable";
import { siteBase } from "@/lib/site-hosts";
import { audienceLoginUrl } from "@/server/hiring/audience-policy";
import { listAudience } from "@/server/hiring/audience";
import { allowed } from "@/server/page-access";

export const instant = false;
export default async function AudiencePage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await connection();
  if (!(await allowed("hiring.manage"))) return <NoAccess />;
  const { q = "", page: rawPage } = await searchParams;
  const result = await listAudience(q, Number(rawPage) || 1);
  const loginUrl = audienceLoginUrl(siteBase("public"));
  const queryPage = (page: number) => `/work/audience?${new URLSearchParams({ ...(q ? { q } : {}), page: String(page) })}`;
  return <div className="space-y-6">
    <PageHeader title="Website Audience" />
    <Card>
      <form className="mb-5 flex flex-wrap gap-3">
        <input type="search" name="q" defaultValue={q} aria-label="Search audience" placeholder="Search name or email" className="h-11 w-full max-w-[360px] border border-line bg-surface px-3 text-ink" />
        <button type="submit" className="h-11 border border-line px-4 text-ink">Search</button>
      </form>
      {result.rows.length ? <ScrollableTable label="Public website audience" hint="Scroll sideways to see more columns.">
        <table className="w-full min-w-[720px] text-left text-[15px]">
          <thead className="border-b border-line text-[13px] text-muted"><tr><th className="px-3 py-3 font-medium">Visitor</th><th className="px-3 py-3 font-medium">Applied for · Status</th><th className="px-3 py-3 font-medium">Login URL</th><th className="px-3 py-3 font-medium">Actions</th></tr></thead>
          <tbody className="divide-y divide-line">{result.rows.map((person) => <tr key={person.id} className="hover:bg-tint">
            <td className="px-3 py-3 text-ink"><Link href={`/work/audience/${person.id}`} className="font-medium hover:underline">{person.name}</Link><span className="block text-[13px] text-muted">{person.email}</span></td>
            <td className="px-3 py-3 text-ink">{person.applications.length ? person.applications.map(app => (
              <div className="flex flex-wrap items-center gap-2 py-1" key={app.id}>
                <Link className="hover:underline" href={`/hiring/applications/${app.id}`}>{app.job.title}</Link>
                <StageChip stage={app.stage} />
              </div>
            )) : "No applications"}</td>
            <td className="px-3 py-3"><a href={loginUrl} target="_blank" rel="noopener noreferrer" className="text-brand-strong underline underline-offset-4">{loginUrl}</a></td>
            <td className="px-3 py-3"><Link href={`/work/audience/${person.id}`} className="text-brand-strong underline underline-offset-4">View</Link> <Link className="ml-3 text-brand-strong underline" href={`/work/audience/${person.id}?edit=1`}>Edit</Link></td>
          </tr>)}</tbody>
        </table>
      </ScrollableTable> : <p className="text-ink">{q ? "No visitors match this search." : "No public visitors have signed in yet."}</p>}
      <div className="mt-4 flex items-center justify-between text-sm text-muted"><span>{result.total} signed-in visitors · page {result.page} of {result.pages}</span><span className="flex gap-4">{result.page > 1 ? <Link href={queryPage(result.page - 1)} className="text-brand-strong">Previous</Link> : null}{result.page < result.pages ? <Link href={queryPage(result.page + 1)} className="text-brand-strong">Next</Link> : null}</span></div>
    </Card>
  </div>;
}
