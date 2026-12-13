"use client";
// Account button in the header: who is signed in, the demo notice, and sign out.
import { LogOut, Play } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { setLocaleAction } from "@/app/locale-actions";
import { signOut } from "@/app/session-actions";
import { useLocale, useT } from "@/components/i18n/I18nProvider";
import { LOCALES, LOCALE_NAMES } from "@/lib/i18n";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

export function AccountMenu({ name, email, role, demo }: { name: string; email: string; role: string; demo: boolean }) {
  const t = useT();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [switching, startSwitch] = useTransition();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="flex items-center gap-3">
      {demo ? (
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-tint px-3 text-[12px] font-medium text-brand-strong">
          <Play size={11} aria-hidden /> {t("account.demo")}
        </span>
      ) : null}
      <div ref={ref} className="relative">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={t("account.menu")}
          className="inline-flex size-9 items-center justify-center rounded-full bg-tint text-[13px] font-semibold text-brand-strong transition-transform duration-fast ease-standard hover:scale-105 active:scale-95"
        >
          {initials(name)}
        </button>
        {open ? (
          <div role="menu" className="pop absolute right-0 top-11 z-40 w-64 rounded-card border border-line bg-surface p-2 shadow-float">
            <div className="px-3 py-2.5">
              <p className="truncate text-[14px] font-medium text-ink">{name}</p>
              <p className="truncate text-[13px] text-muted">{email}</p>
              <p className="mt-1 text-[12px] text-muted">{t(`role.${role}`)}</p>
            </div>
            <div className="border-t border-line px-3 py-2.5" role="group" aria-label={t("account.language")}>
              <p className="mb-1.5 text-[12px] text-muted">{t("account.language")}</p>
              <div className="flex gap-1.5">
                {LOCALES.map((l) => (
                  <button
                    key={l}
                    type="button"
                    disabled={switching}
                    aria-pressed={l === locale}
                    onClick={() => startSwitch(async () => { await setLocaleAction(l); setOpen(false); })}
                    className={`h-8 flex-1 rounded-control border text-[13px] transition-colors duration-fast ${l === locale ? "border-action bg-action text-on-action" : "border-line text-ink hover:bg-tint"}`}
                  >
                    {LOCALE_NAMES[l]}
                  </button>
                ))}
              </div>
            </div>
            <form action={signOut} className="border-t border-line pt-1">
              <button
                type="submit"
                role="menuitem"
                className="flex h-10 w-full items-center gap-2.5 rounded-control px-3 text-[14px] text-ink transition-colors duration-fast hover:bg-tint"
              >
                <LogOut size={16} aria-hidden /> {demo ? t("account.leave_demo") : t("account.signout")}
              </button>
            </form>
          </div>
        ) : null}
      </div>
    </div>
  );
}
