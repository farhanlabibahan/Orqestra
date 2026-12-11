// Calm public frame for the careers pages (M13): company name, language switch, content on bg. Owner: Person C.
// Server component, no client JavaScript.
import Link from "next/link";
import type { ReactNode } from "react";
import type { Locale } from "@/lib/i18n";
import { BN_LEADING, tc } from "@/lib/careers-text";

export function CareersFrame({ org, lang, path, children }: { org: { name: string; logoUrl?: string }; lang: Locale; path: string; children: ReactNode }) {
  const other: Locale = lang === "en" ? "bn" : "en";
  return (
    <div lang={lang} className={`min-h-dvh bg-bg ${lang === "bn" ? BN_LEADING : ""}`}>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-5 py-4">
          <Link href={lang === "bn" ? "/careers?lang=bn" : "/careers"} className="flex items-center gap-3 text-[17px] font-semibold text-ink">
            {org.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={org.logoUrl} alt="" width={28} height={28} className="size-7 rounded-icon object-contain" />
            ) : null}
            {org.name}
          </Link>
          <nav aria-label={tc("careers.lang", lang)} className="flex gap-3 text-[14px]">
            <Link href={`${path}${other === "bn" ? "?lang=bn" : ""}`} hrefLang={other} lang={other} className="text-brand-strong underline underline-offset-2">
              {other === "bn" ? "বাংলা" : "English"}
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-10">{children}</main>
    </div>
  );
}
