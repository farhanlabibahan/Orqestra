// The shell for /jobs: company mark, nav, and who is signed in. Server component.
import { Briefcase, LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { signOutAction } from "@/app/(public)/jobs/actions";
import { staffEntry } from "@/lib/site-hosts";
import { DemoBanner } from "@/components/DemoBanner";
import { getCandidate } from "@/server/hiring/candidate-auth";
import { getOrganisation } from "@/server/org/setup";
import { getWebsite } from "@/server/org/website";

export async function JobsFrame({ children, wide = false, medium = false, closed = false, flush = false }: { children: ReactNode; wide?: boolean; medium?: boolean; closed?: boolean; flush?: boolean }) {
  const [org, me, site] = await Promise.all([getOrganisation(), getCandidate(), getWebsite()]);
  const name = org?.name ?? "Orqestra";
  return (
    <div className="min-h-dvh bg-bg">
      <DemoBanner other={{ href: staffEntry(), label: "Open the office side" }} />
      <header className="sticky top-0 z-30 border-b border-line bg-surface/75 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5">
          <Link href="/jobs" className="flex items-center gap-3">
            {org?.logoPath ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src="/api/branding/logo" alt="" width={32} height={32} className="size-8 object-contain" />
            ) : <span aria-hidden className="grid size-8 place-items-center bg-action font-display text-[18px] text-on-action">{name.charAt(0).toUpperCase()}</span>}
            <span className="flex flex-col leading-tight"><span className="max-w-[44vw] truncate font-display text-[20px] text-ink sm:max-w-none">{name}</span><span className="text-[12px] text-muted">Jobs</span></span>
          </Link>
          {closed ? null : <nav aria-label="Jobs" className="flex items-center gap-1 text-[15px]">
            <Link href="/jobs" className="hidden h-10 items-center gap-2 px-3 text-ink hover:bg-tint sm:inline-flex"><Briefcase size={16} aria-hidden />Open roles</Link>
            {me ? null : <Link href="/#how" className="hidden h-10 items-center px-3 text-ink hover:bg-tint sm:inline-flex">How it works</Link>}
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
      {flush ? <main>{children}</main> : <main className={`mx-auto px-5 py-10 ${wide ? "max-w-6xl" : medium ? "max-w-3xl" : "max-w-xl"}`}>{children}</main>}
      <footer className="border-t border-line bg-surface/60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-5 py-8 text-[14px] text-muted">
          <span className="font-display text-[18px] text-ink">{name}</span>
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link href="/jobs" className="hover:text-ink">Open roles</Link>
            {site.contact ? <a href={`mailto:${site.contact}`} className="hover:text-ink">{site.contact}</a> : null}
          </nav>
          <p className="basis-full text-[13px]">Your answers and documents are used only for hiring. Ask us to remove them any time. Voice interviews are processed in your browser; recordings are never uploaded.</p>
        </div>
      </footer>
    </div>
  );
}
