"use client";
// Account button in the header: who is signed in, the demo notice, and sign out.
import { LogOut, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { signOut } from "@/app/session-actions";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

export function AccountMenu({ name, email, role, demo }: { name: string; email: string; role: string; demo: boolean }) {
  const [open, setOpen] = useState(false);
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
          <Play size={11} aria-hidden /> Demo company
        </span>
      ) : null}
      <div ref={ref} className="relative">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label="Account menu"
          className="inline-flex size-9 items-center justify-center rounded-full bg-tint text-[13px] font-semibold text-brand-strong transition-transform duration-fast ease-standard hover:scale-105 active:scale-95"
        >
          {initials(name)}
        </button>
        {open ? (
          <div role="menu" className="pop absolute right-0 top-11 z-40 w-64 rounded-card border border-line bg-surface p-2 shadow-float">
            <div className="px-3 py-2.5">
              <p className="truncate text-[14px] font-medium text-ink">{name}</p>
              <p className="truncate text-[13px] text-muted">{email}</p>
              <p className="mt-1 text-[12px] text-muted">{role.charAt(0) + role.slice(1).toLowerCase()}</p>
            </div>
            <form action={signOut} className="border-t border-line pt-1">
              <button
                type="submit"
                role="menuitem"
                className="flex h-10 w-full items-center gap-2.5 rounded-control px-3 text-[14px] text-ink transition-colors duration-fast hover:bg-tint"
              >
                <LogOut size={16} aria-hidden /> {demo ? "Leave the demo" : "Sign out"}
              </button>
            </form>
          </div>
        ) : null}
      </div>
    </div>
  );
}
