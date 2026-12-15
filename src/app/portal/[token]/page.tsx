import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { PortalTimeline } from "@/components/hiring/PortalTimeline";
import { PortalWithdraw } from "@/components/hiring/PortalWithdraw";
import { BN_LEADING, tc } from "@/lib/careers-text";
import { getPortalView } from "@/server/hiring/portal";
import { localeOf } from "@/server/hiring/careers";

// Candidate portal (M16), in English or Bangla (C-17). The link is the only credential; the page never shows
// evidence, scores, scorecards or notes.
export const instant = false;
export const metadata: Metadata = { title: "Your application", referrer: "no-referrer", robots: { index: false, follow: false } };

export default async function PortalPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ lang?: string }> }) {
  await connection();
  const [{ token }, sp] = await Promise.all([params, searchParams]);
  const lang = localeOf(sp.lang);
  const other = lang === "en" ? "bn" : "en";
  const r = await getPortalView(token);
  const shell = `min-h-dvh bg-bg px-5 ${lang === "bn" ? BN_LEADING : ""}`;
  const switcher = (
    <Link href={`/portal/${token}${other === "bn" ? "?lang=bn" : ""}`} hrefLang={other} lang={other} className="text-[14px] text-brand-strong underline underline-offset-2">
      {other === "bn" ? "বাংলা" : "English"}
    </Link>
  );

  if (!r.ok) {
    return (
      <main lang={lang} className={`flex items-center justify-center ${shell}`}>
        <div className="w-full max-w-[480px] rounded-card border border-line bg-surface p-8">
          <div className="mb-4 text-right">{switcher}</div>
          <h1 className="font-display text-[28px] leading-9 text-ink">{tc(r.reason === "expired" ? "portal.expired" : "portal.invalid", lang)}</h1>
          <p className="mt-3 text-[15px] leading-6 text-ink">{tc("portal.linkHelp", lang)}</p>
        </div>
      </main>
    );
  }

  const v = r.view;
  const date = new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "long", year: "numeric" }).format(v.lastChange);
  return (
    <main lang={lang} className={`py-10 ${shell}`}>
      <div className="mx-auto w-full max-w-[560px] space-y-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[15px] font-semibold text-ink">{v.organisation}</p>
          {switcher}
        </div>
        <section className="rounded-card border border-line bg-surface p-6">
          <p className="text-[14px] text-muted">{tc("portal.hello", lang, { name: v.candidateName })}</p>
          <h1 className="mt-1 font-display text-[30px] leading-9 text-ink">{v.jobTitle}</h1>
          <dl className="mt-5 grid gap-3 text-[15px] sm:grid-cols-2">
            <div><dt className="text-[13px] text-muted">{tc("portal.now", lang)}</dt><dd className="font-medium text-ink">{v.withdrawn ? tc("portal.withdrawn", lang) : tc(`portal.step.${v.step}`, lang)}</dd></div>
            <div><dt className="text-[13px] text-muted">{tc("portal.lastChange", lang)}</dt><dd className="text-ink">{date}</dd></div>
          </dl>
        </section>

        <section aria-labelledby="tl" className="rounded-card border border-line bg-surface p-6">
          <h2 id="tl" className="mb-4 text-[17px] font-semibold text-ink">{tc("portal.progress", lang)}</h2>
          <PortalTimeline
            items={v.timeline.map((i) => ({ ...i, text: i.label === "Closed" && v.withdrawn ? tc("portal.withdrawn", lang) : tc(`portal.step.${i.label}`, lang) }))}
            label={tc("portal.progress", lang)}
            doneText={tc("portal.done", lang)}
            hereText={tc("portal.here", lang)}
          />
          <h3 className="mt-6 text-[15px] font-semibold text-ink">{tc("portal.nextTitle", lang)}</h3>
          <p className="mt-1 text-[15px] leading-6 text-ink">{v.appointments.length ? (lang === "bn" ? "আপনার নির্ধারিত সাক্ষাৎকারের তথ্য নিচে আছে।" : "Your scheduled interview details are below.") : tc(v.nextKey, lang)}</p>
          {v.appointments.length ? <ul className="mt-4 space-y-3">{v.appointments.map((appointment, index) => <li key={`${appointment.scheduledAt.toISOString()}-${index}`} className="rounded-control border border-line p-3">
            <p className="font-medium">{new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" }).format(appointment.scheduledAt)} ({lang === "bn" ? "ঢাকার সময়" : "Dhaka time"})</p>
            <p>{({ video: lang === "bn" ? "ভিডিও কল" : "Video call", onsite: lang === "bn" ? "সরাসরি" : "On site", phone: lang === "bn" ? "ফোন" : "Phone" } as Record<string, string>)[appointment.mode] ?? appointment.mode}</p>
            <p className="whitespace-pre-wrap break-words">{appointment.meetingDetails || (lang === "bn" ? "নিয়োগ দল বিস্তারিত জানাবে।" : "The hiring team will share meeting details separately.")}</p>
          </li>)}</ul> : null}
        </section>

        <section aria-labelledby="yd" className="rounded-card border border-line bg-surface p-6">
          <h2 id="yd" className="text-[17px] font-semibold text-ink">{tc("portal.dataTitle", lang)}</h2>
          <p className="mt-1 text-[14px] leading-6 text-muted">{tc("portal.dataHelp", lang)}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <a href={`/portal/${token}/data`} className="inline-flex h-10 items-center rounded-control bg-action px-4 text-[15px] font-medium text-on-action hover:bg-action-hover" download>
              {tc("portal.download", lang)}
            </a>
            {v.canWithdraw ? (
              <PortalWithdraw
                token={token}
                text={{
                  open: tc("portal.wd.open", lang), title: tc("portal.wd.title", lang), body: tc("portal.wd.body", lang), yes: tc("portal.wd.yes", lang),
                  busy: tc("portal.wd.busy", lang), keep: tc("portal.wd.keep", lang), error: tc("portal.wd.error", lang),
                }}
              />
            ) : null}
          </div>
        </section>
      </div>
    </main>
  );
}
