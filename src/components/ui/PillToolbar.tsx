// Floating pill toolbar (design.md 6, item 4): bottom centre of the content area;
// on compact widths it docks to the bottom edge. Owner: Person A.
import type { ReactNode } from "react";

export function PillToolbar({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div
      role="toolbar"
      aria-label={label}
      className="pill-in pointer-events-auto absolute bottom-6 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-surface p-2 pl-3 shadow-[0_2px_4px_rgba(43,31,23,0.05),0_18px_44px_rgba(43,31,23,0.16)] max-md:bottom-0 max-md:left-0 max-md:w-full max-md:translate-x-0 max-md:justify-center max-md:rounded-none max-md:p-3"
    >
      {children}
    </div>
  );
}
