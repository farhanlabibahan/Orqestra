"use client";
// "Run evidence check" with the AI-outage banner and manual path (design.md 10.4, AI-21, AI-23). Owner: Person C.
import { useState, useTransition } from "react";
import { runEvidenceCheckAction } from "@/app/(app)/hiring/actions";
import { Button } from "@/components/ui/Button";

export function RunEvidenceCheck({ applicationId, again }: { applicationId: string; again: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<{ text: string; ai: boolean } | null>(null);

  return (
    <div className="flex flex-col items-end gap-2">
      <Button
        variant={again ? "secondary" : "primary"}
        disabled={pending}
        leading={pending ? <span className={again ? "spinner-dark" : "spinner"} aria-hidden /> : null}
        onClick={() => {
          setError(null);
          start(async () => {
            const r = await runEvidenceCheckAction(applicationId);
            if (!r.ok) setError({ text: r.error, ai: Boolean(r.aiUnavailable) });
          });
        }}
      >
        {pending ? "Checking evidence" : again ? "Run the check again" : "Run evidence check"}
      </Button>
      {error ? (
        error.ai ? (
          <p role="status" className="pop max-w-[42ch] rounded-control bg-tint px-3 py-2 text-[14px] text-ink">
            {error.text} Read the résumé below and record your own notes, or paste clearer text and try again later.
          </p>
        ) : (
          <p role="alert" className="max-w-[42ch] text-right text-[14px] text-danger">
            {error.text}
          </p>
        )
      ) : null}
    </div>
  );
}
