// Floating pill toolbar (design.md 6, item 4): bottom centre of the content area;
// on compact widths it docks to the bottom edge. Owner: Person A.
import type { ReactNode } from "react";

export function PillToolbar({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div
      role="toolbar"
      aria-label={label}
      className="pointer-events-auto absolute bottom-6 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 border border-line bg-surface p-2 max-md:bottom-0 max-md:left-0 max-md:w-full max-md:translate-x-0 max-md:justify-center max-md:p-3"
    >
      {children}
    </div>
  );
}
