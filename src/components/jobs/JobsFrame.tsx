// The shell for /jobs: company mark, nav, and who is signed in. Server component.
import { Briefcase, LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { signOutAction } from "@/app/(public)/jobs/actions";
import { hostConfig, pathMode, staffEntry } from "@/lib/site-hosts";
import { siteBase } from "@/lib/site-hosts";
import { DemoBanner } from "@/components/DemoBanner";
import { getCandidate } from "@/server/hiring/candidate-auth";
import { getOrganisation } from "@/server/org/setup";
import { getWebsite } from "@/server/org/website";

export async function JobsFrame({ children, wide = false, medium = false, closed = false }: { children: ReactNode; wide?: boolean; medium?: boolean; closed?: boolean }) {
  const [org, me, site] = await Promise.all([getOrganisation(), getCandidate(), getWebsite()]);
  const name = org?.name ?? "Orqestra";
  return (
    <div className="min-h-dvh bg-bg">
      <DemoBanner other={{ href: staffEntry(), label: "Open the office side" }} />
      <header className="sticky top-0 z-20 border-b border-line bg-surface/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5">
          <Link href="/jobs" className="flex items-center gap-3">
            {org?.logoPath ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src="/api/branding/logo" alt="" width={32} height={32} className="size-8 object-contain" />
            ) : <span aria-hidden className="grid size-8 place-items-center bg-action font-display text-[18px] text-on-action">{name.charAt(0).toUpperCase()}</span>}
            <span className="flex flex-col leading-tight"><span className="font-display text-[20px] text-ink">{name}</span><span className="text-[12px] text-muted">Jobs</span></span>
          </Link>
          {closed ? null : <nav aria-label="Jobs" className="flex items-center gap-1 text-[15px]">
            <Link href="/jobs" className="inline-flex h-10 items-center gap-2 px-3 text-ink hover:bg-tint"><Briefcase size={16} aria-hidden />Open roles</Link>
            {me ? (
              <>
                <Link href="/jobs/me" className="inline-flex h-10 items-center gap-2 px-3 text-ink hover:bg-tint"><UserRound size={16} aria-hidden /><span className="max-w-[140px] truncate">{me.name.split(" ")[0]}</span></Link>
                <form action={signOutAction}><button type="submit" aria-label="Sign out" className="inline-flex h-10 items-center gap-2 px-3 text-muted hover:bg-tint hover:text-ink"><LogOut size={16} aria-hidden /><span className="hidden sm:inline">Sign out</span></button></form>
              </>
            ) : (
              <>
                <Link href="/jobs/sign-in" className="inline-flex h-10 items-center px-3 text-ink hover:bg-tint">Sign in</Link>
                <Link href="/jobs/sign-up" className="inline-flex h-10 items-center bg-action px-4 font-medium text-on-action hover:bg-action-hover">Create account</Link>
              </>
            )}
          </nav>}
        </div>
      </header>
      <main className={`mx-auto px-5 py-10 ${wide ? "max-w-6xl" : medium ? "max-w-3xl" : "max-w-xl"}`}>{children}</main>
      <footer className="border-t border-line py-6 text-center text-[13px] text-muted">{name} · Your answers and documents are only used for hiring. Ask us to remove them any time.{site.contact ? <> · <a href={`mailto:${site.contact}`} className="underline underline-offset-4 hover:text-ink">{site.contact}</a></> : null}{hostConfig() || pathMode() ? <> · <a href={hostConfig() ? siteBase("work") : staffEntry()} className="underline underline-offset-4 hover:text-ink">Staff sign in</a></> : null}</footer>
    </div>
  );
}
