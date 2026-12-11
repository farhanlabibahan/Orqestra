// Evidence status as a word and an icon, never colour alone (design.md 10.1, FR-M10-09). Owner: Person C.
import { AlertTriangle, Check, FileText, Minus } from "lucide-react";
import type { EvidenceStatus } from "@/server/hiring/evidence-status";

export const EVIDENCE_LABEL: Record<EvidenceStatus, string> = {
  SELF_REPORTED: "Self-reported",
  VERIFIED: "Verified",
  NEEDS_VERIFICATION: "Needs verification",
  MISSING: "Missing",
};

const STYLE: Record<EvidenceStatus, { cls: string; Icon: typeof Check }> = {
  SELF_REPORTED: { cls: "text-muted border-line", Icon: FileText },
  VERIFIED: { cls: "text-success border-success", Icon: Check },
  NEEDS_VERIFICATION: { cls: "text-warning border-warning", Icon: AlertTriangle },
  MISSING: { cls: "text-muted border-line", Icon: Minus },
};

export function EvidenceStatusPill({ status }: { status: EvidenceStatus }) {
  const { cls, Icon } = STYLE[status];
  // `key` makes the pill re-mount on a change, so it fades in instead of flashing colour (design.md 7.5).
  return (
    <span key={status} className={`pop inline-flex shrink-0 items-center gap-1.5 rounded-full border bg-surface px-2.5 py-0.5 text-[13px] font-medium ${cls}`}>
      <Icon size={14} aria-hidden />
      {EVIDENCE_LABEL[status]}
    </span>
  );
}

/** What the recruiter does next for each status (HR Product Plan, "Candidate Evidence Matrix"). */
export const NEXT_STEP: Record<EvidenceStatus, string> = {
  SELF_REPORTED: "Treat this as the candidate's own claim. Open the passage and verify it, or ask about it in the interview.",
  VERIFIED: "Checked against the source by a reviewer.",
  NEEDS_VERIFICATION: "The quoted words are not in the document. Check the source by hand before relying on this.",
  MISSING: "No evidence in the documents. Missing evidence alone is never a reason to reject. Ask the question below.",
};
