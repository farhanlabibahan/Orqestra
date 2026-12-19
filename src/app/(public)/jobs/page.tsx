import { ArrowRight, ArrowUpRight, Building2, FileUp, Home, Lock, MapPin, Mic, Search, Sparkles, UserCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { JobsFrame } from "@/components/jobs/JobsFrame";
import { InterviewPreview } from "@/components/jobs/InterviewPreview";
import { getCandidate } from "@/server/hiring/candidate-auth";
import { WORK_MODES, requireOffice, searchJobs } from "@/server/hiring/jobs-portal";

export const instant = false;
export const metadata: Metadata = { title: "Jobs" };

const MODE: Record<string, { label: string; icon: typeof Home }> = { remote: { label: "Remote", icon: Home }, hybrid: { label: "Hybrid", icon: Building2 }, onsite: { label: "On-site", icon: MapPin } };
const select = "h-12 min-w-0 border border-line bg-surface px-3 text-[15px] text-ink outline-none focus:border-brand";
const STEPS = [
  { icon: FileUp, title: "Apply in a minute", text: "Create a profile, attach your résumé and tell us why this role." },
  { icon: Mic, title: "Talk to our AI interviewer", text: "A short conversation, by voice or in writing, whenever suits you. No scheduling, no time pressure." },
  { icon: UserCheck, title: "A person decides", text: "The AI never scores or rejects you. A real person on the team reads your answers and replies." },
] as const;

export default async function JobsPage({ searchParams }: { searchParams: Promise<{ q?: string; mode?: string; dept?: string }> }) {
  await connection();
  const site = await requireOffice();
  const sp = await searchParams;
  const filtered = Boolean(sp.q || sp.mode || sp.dept);
  const [found, all, me] = await Promise.all([searchJobs({ q: sp.q, mode: sp.mode, department: sp.dept }), filtered ? searchJobs({}) : null, getCandidate()]);
  const { jobs } = found;
  const { jobs: every, departments } = all ?? found;
  const withInterview = every.filter((j) => j.aiInterview).length;

  return (
    <JobsFrame flush>
      <section className="relative isolate overflow-hidden border-b border-line">
        <div aria-hidden className="jobs-wash" />
        <div className="relative z-10 mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:pb-24 lg:pt-20">
          <div>
            <p className="inline-flex items-center gap-2 bg-action px-3 py-1.5 text-[13px] font-medium text-on-action"><Sparkles size={14} aria-hidden />{every.length} open role{every.length === 1 ? "" : "s"}{withInterview > 0 ? " · AI interviews, day or night" : ""}</p>
            <h1 className="mt-6 font-display text-[44px] leading-[1.06] text-ink sm:text-[56px] lg:text-[68px]">{site.headline}</h1>
            <p className="mt-5 max-w-[56ch] text-[18px] leading-8 text-ink/85">{site.intro}</p>
            <form action="/jobs#roles" className="mt-8 flex max-w-2xl flex-col gap-2 sm:flex-row">
              <label className="flex min-w-0 flex-1 items-center gap-2 border border-line bg-surface px-3 shadow-float focus-within:border-brand">
                <Search size={18} aria-hidden className="shrink-0 text-muted" />
                <input name="q" defaultValue={sp.q ?? ""} aria-label="Search roles" placeholder="Search by role, skill or team" className="h-14 min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-muted" />
              </label>
              <button type="submit" className="inline-flex h-14 items-center justify-center gap-2 bg-action px-7 text-[16px] font-medium text-on-action transition-colors duration-fast hover:bg-action-hover">Find roles<ArrowRight size={18} aria-hidden /></button>
            </form>
            <p className="mt-5 flex items-center gap-2 text-[14px] text-muted"><Lock size={14} aria-hidden />Talk or type. Voice is processed on your device, and recordings are never uploaded.</p>
          </div>
          <InterviewPreview />
        </div>
      </section>

      <section id="how" aria-labelledby="how-h" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16">
        <h2 id="how-h" className="font-display text-[34px] leading-10 text-ink">How hiring works here</h2>
        <ol className="mt-8 grid gap-x-10 gap-y-8 border-t border-line pt-8 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative">
              <span className="grid size-11 place-items-center bg-tint text-brand-strong"><s.icon size={22} strokeWidth={1.6} aria-hidden /></span>
              <h3 className="mt-4 font-display text-[22px] leading-7 text-ink"><span className="mr-2 text-muted">{i + 1}.</span>{s.title}</h3>
              <p className="mt-2 text-[15px] leading-7 text-ink/85">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="roles" aria-labelledby="roles-h" className="scroll-mt-20 border-t border-line bg-surface/50">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="roles-h" className="font-display text-[34px] leading-10 text-ink">Open roles</h2>
            <form action="/jobs#roles" className="flex flex-wrap items-center gap-2">
              {sp.q ? <input type="hidden" name="q" value={sp.q} /> : null}
              <select name="mode" defaultValue={sp.mode ?? ""} aria-label="Work style" className={select}><option value="">Any work style</option>{WORK_MODES.map((m) => <option key={m} value={m}>{MODE[m].label}</option>)}</select>
              {departments.length > 0 ? <select name="dept" defaultValue={sp.dept ?? ""} aria-label="Team" className={select}><option value="">All teams</option>{departments.map((d) => <option key={d} value={d}>{d}</option>)}</select> : null}
              <button type="submit" className="h-12 border border-line bg-surface px-5 text-[15px] text-ink hover:bg-tint">Filter</button>
              {filtered ? <Link href="/jobs#roles" className="px-2 text-[14px] text-brand-strong underline underline-offset-4">Clear</Link> : null}
            </form>
          </div>
          <p className="mt-3 text-[14px] text-muted" aria-live="polite">{jobs.length} role{jobs.length === 1 ? "" : "s"}{filtered ? " match" : ""}</p>
          {jobs.length === 0 ? (
            <p className="mt-6 border border-line bg-surface p-10 text-center text-[16px] text-muted">No roles match. Try a different search, or check back soon.</p>
          ) : (
            <ul className="mt-6 border-t border-line">
              {jobs.map((j) => {
                const Mode = MODE[j.workMode] ?? MODE.onsite;
                return (
                  <li key={j.id} className="border-b border-line">
                    <Link href={`/jobs/${j.id}`} className="group relative grid items-center gap-x-8 gap-y-2 px-4 py-7 transition-colors duration-fast hover:bg-tint/70 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_auto]">
                      <span aria-hidden className="absolute inset-y-0 left-0 w-1 origin-top scale-y-0 bg-brand transition-transform duration-base group-hover:scale-y-100" />
                      <span>
                        <span className="block font-display text-[26px] leading-8 text-ink">{j.title}</span>
                        <span className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-muted">
                          {j.department ? <span className="inline-flex items-center gap-1.5"><Building2 size={14} aria-hidden />{j.department}</span> : null}
                          <span className="inline-flex items-center gap-1.5"><Mode.icon size={14} aria-hidden />{Mode.label}</span>
                          {j.aiInterview ? <span className="inline-flex items-center gap-1.5 text-brand-strong"><Sparkles size={14} aria-hidden />AI interview</span> : null}
                        </span>
                      </span>
                      <span className="text-[15px] leading-7 text-ink/85">{j.blurb}</span>
                      <span className="inline-flex items-center gap-1.5 text-[15px] font-medium text-brand-strong">View role<ArrowUpRight size={18} aria-hidden className="transition-transform duration-fast group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {site.about ? (
        <section aria-labelledby="about-h" className="mx-auto grid max-w-6xl gap-8 px-5 py-16 md:grid-cols-[minmax(0,0.4fr)_minmax(0,1fr)]">
          <h2 id="about-h" className="font-display text-[34px] leading-10 text-ink">About {site.company}</h2>
          <p className="whitespace-pre-line text-[18px] leading-8 text-ink/90">{site.about}</p>
        </section>
      ) : null}

      {me ? null : (
        <section className="relative isolate overflow-hidden bg-brand-panel text-white">
          <div aria-hidden className="absolute inset-0 -z-10 opacity-40 [background:radial-gradient(40%_80%_at_85%_20%,#8fd6e2,transparent_70%)]" />
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-14">
            <div><h2 className="font-display text-[34px] leading-10">Ready when you are</h2><p className="mt-2 text-[17px] text-white/85">One profile, every role. Apply once and talk to the interviewer whenever suits you.</p></div>
            <Link href="/jobs/sign-up" className="inline-flex h-14 items-center gap-2 bg-white px-8 text-[16px] font-medium text-brand-strong transition-colors duration-fast hover:bg-tint">Create your profile<ArrowRight size={18} aria-hidden /></Link>
          </div>
        </section>
      )}
    </JobsFrame>
  );
}
