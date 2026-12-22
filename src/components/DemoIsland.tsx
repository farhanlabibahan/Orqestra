"use client";
// The demo notice: a small floating "Demo" pill at the top of the screen that opens, like a phone's dynamic island,
// into the details and the role switcher. It floats over the page, so it takes no space and nothing jumps.
import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const WHO = [["SUPER_ADMIN", "Super Admin"], ["ADMIN", "HR Admin"], ["EMPLOYEE", "Employee"], ["CANDIDATE", "Candidate"]] as const;

export function DemoIsland({ other, mailboxHref }: { other: { href: string; label: string }; mailboxHref: string | null }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  // Hovering opens it on a computer; leaving closes it after a short moment. Touch uses the tap.
  const hover = (on: boolean, e: React.PointerEvent) => {
    if (e.pointerType === "touch") return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(on), on ? 60 : 350);
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex justify-center px-3" data-no-swap>
      <div ref={box} role="note" onPointerEnter={(e) => hover(true, e)} onPointerLeave={(e) => hover(false, e)}
        className={`pointer-events-auto overflow-hidden bg-[#0e0e12] text-white shadow-[0_10px_30px_rgb(0_0_0/0.28)] transition-[width,border-radius] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${open ? "w-[min(100%,440px)] rounded-[26px]" : "w-[118px] rounded-full"}`}>
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label="Demo information and user switcher"
          className="flex h-9 w-full items-center justify-center gap-2 px-4 text-[13px] font-semibold tracking-wide">
          <span aria-hidden className="size-2 rounded-full bg-[#3ddc84] shadow-[0_0_8px_#3ddc84]" />
          Demo
          <ChevronDown size={14} aria-hidden className={`transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
        </button>
        <div className={`grid transition-[grid-template-rows,opacity] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
          <div className="min-h-0 overflow-hidden" aria-hidden={!open} inert={!open}>
            <div className="space-y-3 px-5 pb-4 pt-1 text-[13px]">
              <p className="leading-5 text-white/80">This is a demo with made-up people and jobs. It resets every night.</p>
              <div>
                <p className="mb-1.5 text-[11px] uppercase tracking-wider text-white/50">View as</p>
                <div className="flex flex-wrap gap-1.5">
                  {WHO.map(([key, label]) => <a key={key} href={`/api/demo/enter?as=${key}`} className="rounded-full bg-white/12 px-3 py-1.5 font-medium text-white transition-colors duration-150 hover:bg-white hover:text-[#0e0e12]">{label}</a>)}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-white/12 pt-3">
                {mailboxHref ? <a href={mailboxHref} className="font-medium underline underline-offset-4 hover:text-white/80">Demo mailbox</a> : null}
                <a href={other.href} className="text-white/70 underline underline-offset-4 hover:text-white">{other.label}</a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
