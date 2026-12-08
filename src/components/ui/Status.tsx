// Status pill: an icon and a word, never colour alone (design.md principle 4). Owner: Person A.
import { AlertTriangle, CheckCircle2, CircleDashed, XCircle } from "lucide-react";
import type { ReactNode } from "react";

type Tone = "success" | "warning" | "danger" | "neutral";

const tones: Record<Tone, { cls: string; icon: ReactNode }> = {
  success: { cls: "text-success border-success", icon: <CheckCircle2 size={14} aria-hidden /> },
  warning: { cls: "text-warning border-warning", icon: <AlertTriangle size={14} aria-hidden /> },
  danger: { cls: "text-danger border-danger", icon: <XCircle size={14} aria-hidden /> },
  neutral: { cls: "text-muted border-line", icon: <CircleDashed size={14} aria-hidden /> },
};

export function StatusPill({ tone, children }: { tone: Tone; children: ReactNode }) {
  const t = tones[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border bg-surface px-2.5 py-0.5 text-[13px] font-medium ${t.cls}`}>
      {t.icon}
      {children}
    </span>
  );
}

/** AI-written text carries this tag and its source (design.md principle 5). */
export function AiTag({ source }: { source: string }) {
  return (
    <span className="inline-flex items-center rounded-full bg-tint px-2.5 py-0.5 text-[12px] font-medium text-brand-strong">
      AI-assisted · {source}
    </span>
  );
}
