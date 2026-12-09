"use client";
import { LogOut } from "lucide-react";
import { useState, useTransition } from "react";
import { closeCaseAction } from "@/app/(app)/exit/actions";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

export function CloseCase({ caseId, openHandovers, openOther }: { caseId: string; openHandovers: number; openOther: number }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const needsReason = openHandovers > 0 && openOther === 0;
  const blocked = openOther > 0;
  return (
    <Card>
      <h2 className="mb-2 text-[18px] font-semibold text-ink">Close the case</h2>
      {blocked ? <p className="mb-3 text-ink">{openOther} {openOther === 1 ? "task is" : "tasks are"} still open.</p> : null}
      {needsReason ? (
        <div className="mb-3 max-w-[480px]">
          <label htmlFor="reason" className="mb-1.5 block text-[13px] font-medium text-ink">Reason for closing with open handovers</label>
          <input id="reason" value={reason} onChange={(e) => setReason(e.target.value)} className="h-11 w-full rounded-control border border-line bg-surface px-3 text-[15px] outline-none focus:border-brand" />
        </div>
      ) : null}
      <Button
        variant="destructive"
        leading={<LogOut size={16} aria-hidden />}
        disabled={pending || blocked || (needsReason && !reason.trim())}
        onClick={() => start(async () => { const r = await closeCaseAction(caseId, reason); setError(r.error ?? null); })}
      >
        Close case and mark as exited
      </Button>
      {error ? <p role="alert" className="mt-2 text-[13px] text-danger">{error}</p> : null}
    </Card>
  );
}
