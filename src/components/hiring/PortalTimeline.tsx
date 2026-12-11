// Candidate Trust Timeline (M16): milestones and what happens next. Owner: Person C. Server component.
import { Check } from "lucide-react";
import type { TimelineItem } from "@/server/hiring/portal";

export function PortalTimeline({ items, closedLabel }: { items: TimelineItem[]; closedLabel?: string }) {
  return (
    <ol aria-label="Application progress" className="space-y-0">
      {items.map((s, i) => (
        <li key={s.label} className="relative flex gap-3 pb-5 last:pb-0" aria-current={s.status === "current" ? "step" : undefined}>
          {i < items.length - 1 ? <span aria-hidden className={`absolute left-3 top-7 h-[calc(100%-20px)] w-px ${s.status === "done" ? "bg-brand" : "bg-line"}`} /> : null}
          <span
            className={`relative z-10 inline-flex size-6 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold ${
              s.status === "done" ? "bg-brand text-on-action" : s.status === "current" ? "border-2 border-brand bg-surface text-brand-strong" : "border border-line bg-surface text-muted"
            }`}
          >
            {s.status === "done" ? <Check size={14} aria-hidden /> : i + 1}
          </span>
          <span className={`pt-0.5 text-[15px] ${s.status === "todo" ? "text-muted" : "font-medium text-ink"}`}>
            {s.label === "Closed" && closedLabel && s.status === "current" ? closedLabel : s.label}
            <span className="sr-only">{s.status === "done" ? " (done)" : s.status === "current" ? " (where your application is now)" : ""}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
