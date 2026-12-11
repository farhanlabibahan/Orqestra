import type { Metadata } from "next";
import { connection } from "next/server";
import { PortalTimeline } from "@/components/hiring/PortalTimeline";
import { PortalWithdraw } from "@/components/hiring/PortalWithdraw";
import { getPortalView } from "@/server/hiring/portal";

// Candidate portal (M16). The link is the only credential; the page never shows evidence, scores, scorecards or notes.
export const instant = false;
export const metadata: Metadata = { title: "Your application", referrer: "no-referrer", robots: { index: false, follow: false } };

const dhaka = (d: Date) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "long", year: "numeric" }).format(d);

export default async function PortalPage({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const r = await getPortalView(token);

  if (!r.ok) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-bg px-5">
        <div className="w-full max-w-[480px] rounded-card border border-line bg-surface p-8">
          <h1 className="font-display text-[28px] leading-9 text-ink">{r.reason === "expired" ? "This link has expired" : "This link does not work"}</h1>
          <p className="mt-3 text-[15px] leading-6 text-ink">
            Links to your application work for 7 days. Reply to any email from the hiring team and ask for a new link.
          </p>
        </div>
      </main>
    );
  }

  const v = r.view;
  return (
    <main className="min-h-dvh bg-bg px-5 py-10">
      <div className="mx-auto w-full max-w-[560px] space-y-5">
        <p className="text-[15px] font-semibold text-ink">{v.organisation}</p>
        <section className="rounded-card border border-line bg-surface p-6">
          <p className="text-[14px] text-muted">Hello {v.candidateName}. Your application for</p>
          <h1 className="mt-1 font-display text-[30px] leading-9 text-ink">{v.jobTitle}</h1>
          <dl className="mt-5 grid gap-3 text-[15px] sm:grid-cols-2">
            <div><dt className="text-[13px] text-muted">Where it is now</dt><dd className="font-medium text-ink">{v.withdrawn ? "Withdrawn" : v.step}</dd></div>
            <div><dt className="text-[13px] text-muted">Last change</dt><dd className="text-ink">{dhaka(v.lastChange)}</dd></div>
          </dl>
        </section>

        <section aria-labelledby="tl" className="rounded-card border border-line bg-surface p-6">
          <h2 id="tl" className="mb-4 text-[17px] font-semibold text-ink">Progress</h2>
          <PortalTimeline items={v.timeline} closedLabel={v.withdrawn ? "Withdrawn" : undefined} />
          <h3 className="mt-6 text-[15px] font-semibold text-ink">What happens next</h3>
          <p className="mt-1 text-[15px] leading-6 text-ink">{v.nextStep}</p>
        </section>

        <section aria-labelledby="yd" className="rounded-card border border-line bg-surface p-6">
          <h2 id="yd" className="text-[17px] font-semibold text-ink">Your data</h2>
          <p className="mt-1 text-[14px] leading-6 text-muted">You can download what we hold about this application at any time.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <a href={`/portal/${token}/data`} className="inline-flex h-10 items-center rounded-control bg-action px-4 text-[15px] font-medium text-on-action hover:bg-action-hover" download>
              Download a copy of my data
            </a>
            {v.canWithdraw ? <PortalWithdraw token={token} /> : null}
          </div>
        </section>
      </div>
    </main>
  );
}
