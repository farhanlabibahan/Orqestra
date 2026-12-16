// Pill toolbar docked to the bottom edge on compact widths (design.md 6, item 4).
// Issue #19: on desktop the sidebar already has every link, so the bar is hidden there. Owner: Person A.
import type { ReactNode } from "react";

export function PillToolbar({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div
      role="toolbar"
      aria-label={label}
      className="pointer-events-auto absolute bottom-0 left-0 z-20 flex w-full items-center justify-center gap-1.5 border-t border-line bg-surface p-3 md:hidden"
    >
      {children}
    </div>
  );
}
