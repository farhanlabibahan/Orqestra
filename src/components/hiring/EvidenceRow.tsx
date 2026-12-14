"use client";
// One criterion on the candidate page: status, quote, source passage and Verify (design.md 10.1). Owner: Person C.
// Verify stays disabled until the reviewer has opened the source passage (FR-M10-07, AI-14).
import { ExternalLink } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { verifyCriterionAction } from "@/app/(app)/hiring/actions";
import { Button } from "@/components/ui/Button";
import { findQuote } from "@/lib/evidence-normalise";
import type { EvidenceItem } from "@/server/hiring/evidence-status";
import { EvidenceStatusPill, NEXT_STEP } from "./EvidenceStatusPill";

export type SourceDoc = { id: string; filename: string; text: string | null };

type Props = {
  applicationId: string;
  evaluationId: string;
  item: EvidenceItem;
  source: SourceDoc | null;
  verifiedLine: string | null;
  canVerify: boolean;
};

export function EvidenceRow({ applicationId, evaluationId, item, source, verifiedLine, canVerify }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const markRef = useRef<HTMLElement>(null);
  const [opened, setOpened] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const hasPassage = Boolean(source?.text) && item.status !== "MISSING";
  const verifiable = canVerify && hasPassage && (item.status === "SELF_REPORTED" || item.status === "NEEDS_VERIFICATION");

  function openPassage() {
    dialogRef.current?.showModal();
    setOpened(true);
    requestAnimationFrame(() => markRef.current?.scrollIntoView({ block: "center" }));
  }

  return (
    <li className="border-t border-line py-5 first:border-t-0 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium text-ink">
            {item.label}
            {item.must ? <span className="ml-2 rounded-full bg-tint px-2 py-0.5 align-middle text-[12px] font-medium text-brand-strong">Must</span> : null}
          </p>
        </div>
        <EvidenceStatusPill status={item.status} />
      </div>

      {item.quote ? (
        <blockquote className="mt-3 rounded-control border border-line bg-bg px-4 py-3 text-[15px] text-ink">“{item.quote}”</blockquote>
      ) : null}

      <p className="mt-2 text-[14px] text-muted">{NEXT_STEP[item.status]}</p>
      {verifiedLine ? <p className="mt-1 text-[14px] text-success">{verifiedLine}</p> : null}

      {hasPassage || verifiable ? (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {hasPassage ? (
            <button
              type="button"
              onClick={openPassage}
              className="inline-flex items-center gap-1.5 text-[15px] font-medium text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <ExternalLink size={15} aria-hidden /> Open source passage
            </button>
          ) : null}
          {verifiable ? (
            <>
              <Button
                variant="secondary"
                disabled={!opened || pending}
                aria-describedby={!opened ? `why-${item.id}` : undefined}
                onClick={() => {
                  setError(null);
                  start(async () => {
                    const r = await verifyCriterionAction(applicationId, evaluationId, item.id);
                    if (!r.ok) setError(r.error);
                  });
                }}
              >
                {pending ? "Verifying" : "Verify"}
              </Button>
              {!opened ? (
                <span id={`why-${item.id}`} className="text-[13px] text-muted">
                  Open the source passage first.
                </span>
              ) : null}
            </>
          ) : null}
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="mt-2 text-[14px] text-danger">
          {error}
        </p>
      ) : null}

      {hasPassage && source ? (
        <dialog
          ref={dialogRef}
          aria-labelledby={`dlg-${item.id}`}
          className="m-auto w-[min(640px,92vw)] rounded-card border border-line bg-surface p-0 text-ink shadow-float backdrop:bg-ink/30"
        >
          <div className="flex items-center justify-between gap-3 border-b border-line px-6 py-4">
            <h3 id={`dlg-${item.id}`} className="text-[18px] font-semibold">
              Source: {source.filename}
            </h3>
            <Button variant="secondary" onClick={() => dialogRef.current?.close()}>
              Close
            </Button>
          </div>
          <Passage text={source.text ?? ""} quote={item.quote} markRef={markRef} />
        </dialog>
      ) : null}
    </li>
  );
}

function Passage({ text, quote, markRef }: { text: string; quote: string | null; markRef: React.RefObject<HTMLElement | null> }) {
  const at = findQuote(text, quote);
  return (
    <div tabIndex={0} aria-label="Document text" className="max-h-[60vh] overflow-y-auto px-6 py-4 focus-visible:outline-2 focus-visible:outline-brand">
      {!at ? (
        <p role="status" className="mb-3 text-[14px] text-warning">
          The quoted words were not found in this document. Read the text and decide for yourself.
        </p>
      ) : null}
      <pre className="whitespace-pre-wrap font-sans text-[15px] leading-6 text-ink">
        {at ? (
          <>
            {text.slice(0, at.start)}
            <mark ref={markRef} className="rounded-sm bg-tint px-0.5 text-ink outline outline-1 outline-brand">
              {text.slice(at.start, at.end)}
            </mark>
            {text.slice(at.end)}
          </>
        ) : (
          text
        )}
      </pre>
    </div>
  );
}
