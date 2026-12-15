import type { ReactNode } from "react";

export function ScrollableTable({ label, hint, children }: { label: string; hint: string; children: ReactNode }) {
  return <div>
    <p className="mb-2 text-sm text-muted md:hidden">{hint}</p>
    <div role="region" aria-label={label} tabIndex={0} className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
      {children}
    </div>
  </div>;
}
