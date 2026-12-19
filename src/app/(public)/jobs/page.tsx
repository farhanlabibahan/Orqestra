import { ArrowUpRight, Building2, Home, MapPin, Search, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { requireOffice } from "@/server/hiring/jobs-portal";
import { JobsFrame } from "@/components/jobs/JobsFrame";
import { WORK_MODES, searchJobs } from "@/server/hiring/jobs-portal";

export const instant = false;
export const metadata: Metadata = { title: "Jobs" };

const MODE: Record<string, { label: string; icon: typeof Home }> = { remote: { label: "Remote", icon: Home }, hybrid: { label: "Hybrid", icon: Building2 }, onsite: { label: "On-site", icon: MapPin } };

export default async function JobsPage({ searchParams }: { searchParams: Promise<{ q?: string; mode?: string; dept?: string }> }) {
  await connection();
  const site = await requireOffice();
  const sp = await searchParams;
  const { jobs, departments } = await searchJobs({ q: sp.q, mode: sp.mode, department: sp.dept });
  const link = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const next = { q: sp.q, mode: sp.mode, dept: sp.dept, ...over };
    for (const [k, v] of Object.entries(next)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/jobs?${s}` : "/jobs";
  };
  const chip = (active: boolean) => `inline-flex h-9 items-center px-4 text-[14px] transition-colors duration-fast ${active ? "bg-action text-on-action" : "border border-line bg-surface text-ink hover:bg-tint"}`;

  return (
    <JobsFrame wide>
      <section className="pb-8">
        <h1 className="font-display text-[44px] leading-[52px] text-ink">{site.headline}</h1>
        <p className="mt-3 max-w-[60ch] text-[16px] text-muted">{site.intro}</p>
        <form action="/jobs" className="mt-6 flex max-w-xl items-center gap-2 border border-line bg-surface px-3 focus-within:border-brand">
          <Search size={18} aria-hidden className="text-muted" />
          <input name="q" defaultValue={sp.q ?? ""} aria-label="Search roles" placeholder="Search by role, skill or team" className="h-12 min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-muted" />
          {sp.mode ? <input type="hidden" name="mode" value={sp.mode} /> : null}{sp.dept ? <input type="hidden" name="dept" value={sp.dept} /> : null}
          <button type="submit" className="h-9 bg-action px-4 text-[14px] font-medium text-on-action hover:bg-action-hover">Search</button>
        </form>
        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Filters">
          <Link href={link({ mode: undefined })} className={chip(!sp.mode)}>Any location</Link>
          {WORK_MODES.map((m) => <Link key={m} href={link({ mode: m })} className={chip(sp.mode === m)}>{MODE[m].label}</Link>)}
          {departments.length > 0 ? <span aria-hidden className="mx-1 h-9 w-px bg-line" /> : null}
          {departments.map((d) => <Link key={d} href={link({ dept: sp.dept === d ? undefined : d })} className={chip(sp.dept === d)}>{d}</Link>)}
        </div>
      </section>

      <p className="mb-4 text-[14px] text-muted" aria-live="polite">{jobs.length} open role{jobs.length === 1 ? "" : "s"}</p>
      {jobs.length === 0 ? (
        <p className="border border-line bg-surface p-8 text-center text-[15px] text-muted">No roles match. Try a different search, or check back soon.</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {jobs.map((j) => {
            const Mode = MODE[j.workMode] ?? MODE.onsite;
            return (
              <li key={j.id}>
                <Link href={`/jobs/${j.id}`} className="group flex h-full flex-col border border-line bg-surface/80 p-6 transition-all duration-base hover:-translate-y-0.5 hover:border-brand hover:shadow-float">
                  <span className="flex items-start justify-between gap-4">
                    <span className="font-display text-[24px] leading-8 text-ink">{j.title}</span>
                    <ArrowUpRight size={20} aria-hidden className="mt-1 shrink-0 text-muted transition-colors group-hover:text-brand-strong" />
                  </span>
                  <span className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-muted">
                    {j.department ? <span className="inline-flex items-center gap-1.5"><Building2 size={14} aria-hidden />{j.department}</span> : null}
                    <span className="inline-flex items-center gap-1.5"><Mode.icon size={14} aria-hidden />{Mode.label}</span>
                  </span>
                  <span className="mt-3 flex-1 text-[15px] leading-6 text-ink/90">{j.blurb}</span>
                  {j.aiInterview ? <span className="mt-4 inline-flex w-fit items-center gap-1.5 bg-tint px-2.5 py-1 text-[13px] text-brand-strong"><Sparkles size={13} aria-hidden />Includes an AI interview</span> : null}
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {site.about ? (
        <section aria-labelledby="about-h" className="mt-14 border-t border-line pt-8">
          <h2 id="about-h" className="font-display text-[26px] text-ink">About {site.company}</h2>
          <p className="mt-3 max-w-[70ch] whitespace-pre-line text-[16px] leading-8 text-ink">{site.about}</p>
        </section>
      ) : null}
    </JobsFrame>
  );
}
