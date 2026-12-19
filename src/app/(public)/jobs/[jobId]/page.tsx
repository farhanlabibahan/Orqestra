import { Building2, ChevronLeft, Clock, Home, MapPin, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { requireOffice } from "@/server/hiring/jobs-portal";
import { JobApplyForm } from "@/components/jobs/JobApplyForm";
import { JobsFrame } from "@/components/jobs/JobsFrame";
import { db } from "@/server/db";
import { getCandidate } from "@/server/hiring/candidate-auth";
import { getOpenJob } from "@/server/hiring/careers";
import { readNotice } from "@/server/hiring/consent";

export const instant = false;
export const metadata: Metadata = { title: "Job" };
const MODE: Record<string, { label: string; icon: typeof Home }> = { remote: { label: "Remote", icon: Home }, hybrid: { label: "Hybrid", icon: Building2 }, onsite: { label: "On-site", icon: MapPin } };

export default async function JobPage({ params }: { params: Promise<{ jobId: string }> }) {
  await connection();
  await requireOffice();
  const { jobId } = await params;
  const [job, me] = await Promise.all([getOpenJob(jobId), getCandidate()]);
  const back = <Link href="/jobs" className="inline-flex items-center gap-1 text-[14px] text-brand-strong underline-offset-4 hover:underline"><ChevronLeft size={15} aria-hidden />All roles</Link>;
  if (!job) return <JobsFrame wide>{back}<p role="status" className="mt-6 border border-line bg-surface p-8 text-[15px] text-ink">This role is closed or does not exist.</p></JobsFrame>;

  const extra = await db.job.findUnique({ where: { id: job.id }, select: { aiInterview: true, aiInterviewQuestions: true } });
  const interview = extra?.aiInterview ?? false;
  const existing = me ? await db.application.findFirst({ where: { jobId: job.id, candidateId: me.id }, select: { id: true } }) : null;
  const notice = me && !existing ? await readNotice("en").catch(() => null) : null;
  const Mode = MODE[job.workMode] ?? MODE.onsite;
  const here = `/jobs/${job.id}`;

  return (
    <JobsFrame wide>
      {back}
      <div className="mt-5 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <article>
          <h1 className="font-display text-[40px] leading-[48px] text-ink">{job.title}</h1>
          <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[14px] text-muted">
            {job.department ? <span className="inline-flex items-center gap-1.5"><Building2 size={14} aria-hidden />{job.department}</span> : null}
            <span className="inline-flex items-center gap-1.5"><Mode.icon size={14} aria-hidden />{Mode.label}</span>
            {interview ? <span className="inline-flex items-center gap-1.5 text-brand-strong"><Clock size={14} aria-hidden />About {Math.max(10, (extra?.aiInterviewQuestions ?? 5) * 4)} minutes of written interview</span> : null}
          </p>
          <div className="mt-7 whitespace-pre-line text-[16px] leading-8 text-ink">{job.description}</div>
          {job.criteria.length > 0 ? (
            <section className="mt-9">
              <h2 className="font-display text-[24px] text-ink">What we look for</h2>
              <ul className="mt-3 space-y-2">
                {job.criteria.map((c) => (
                  <li key={c.label} className="flex items-start gap-3 text-[15px] text-ink"><span aria-hidden className="mt-2 size-1.5 shrink-0 bg-brand" /><span>{c.label}{c.must ? <span className="ml-2 bg-tint px-2 py-0.5 text-[12px] text-brand-strong">Must have</span> : null}</span></li>
                ))}
              </ul>
            </section>
          ) : null}
        </article>

        <aside aria-labelledby="apply-h" className="border border-line bg-surface/90 p-6 lg:sticky lg:top-24">
          <h2 id="apply-h" className="font-display text-[24px] text-ink">Apply for this role</h2>
          {interview ? <p className="mt-2 flex items-start gap-2 text-[14px] text-muted"><Sparkles size={15} aria-hidden className="mt-0.5 shrink-0 text-brand-strong" />After you apply you can take a short written interview with our AI interviewer, any time you like. A person reviews it.</p> : null}
          <div className="mt-5">
            {!me ? (
              <div className="space-y-3">
                <Link href={`/jobs/sign-up?next=${encodeURIComponent(here)}`} className="inline-flex h-11 w-full items-center justify-center bg-action px-5 text-[15px] font-medium text-on-action hover:bg-action-hover">Create an account to apply</Link>
                <Link href={`/jobs/sign-in?next=${encodeURIComponent(here)}`} className="inline-flex h-11 w-full items-center justify-center border border-line px-5 text-[15px] text-ink hover:bg-tint">I already have an account</Link>
              </div>
            ) : existing ? (
              <div className="space-y-3"><p className="text-[15px] text-ink">You have already applied for this role.</p><Link href="/jobs/me" className="inline-flex h-11 w-full items-center justify-center bg-action px-5 text-[15px] font-medium text-on-action hover:bg-action-hover">See my applications</Link></div>
            ) : notice ? (
              <>
                <p className="mb-4 text-[14px] text-muted">Applying as <span className="text-ink">{me.name}</span> ({me.email}).</p>
                <JobApplyForm jobId={job.id} notice={{ version: notice.version ?? "n/a", body: notice.body }} interview={interview} />
              </>
            ) : <p role="alert" className="text-[14px] text-danger">Applications are not available right now. Please try again later.</p>}
          </div>
        </aside>
      </div>
    </JobsFrame>
  );
}
