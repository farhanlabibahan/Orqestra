"use client";
import { Check, X } from "lucide-react";
import { useState, useTransition } from "react";
import { decideLeaveAction } from "@/app/(app)/leave/actions";
import { Button } from "@/components/ui/Button";

/** Approve or decline a waiting request. Declining asks for a short note. */
export function DecideRow({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const [declining, setDeclining] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const run = (d: "APPROVED" | "REJECTED") =>
    start(async () => {
      setError(null);
      const r = await decideLeaveAction(id, d, note);
      if (r.error) setError(r.error);
    });
  return (
    <div className="mt-3 flex flex-col gap-2">
      {declining ? (
        <div className="flex flex-wrap items-center gap-2">
          <input autoFocus value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why? A short note" aria-label="Reason for declining" className="h-10 min-w-0 flex-1 rounded-control border border-line bg-surface px-3 text-[14px] outline-none focus:border-brand" />
          <Button variant="destructive" disabled={pending} onClick={() => run("REJECTED")}>Decline</Button>
          <Button variant="secondary" disabled={pending} onClick={() => setDeclining(false)}>Back</Button>
        </div>
      ) : (
        <div className="flex gap-2">
          <Button disabled={pending} onClick={() => run("APPROVED")} leading={<Check size={16} aria-hidden />}>Approve</Button>
          <Button variant="secondary" disabled={pending} onClick={() => setDeclining(true)} leading={<X size={16} aria-hidden />}>Decline</Button>
        </div>
      )}
      {error ? <p role="alert" className="text-[13px] text-danger">{error}</p> : null}
    </div>
  );
}
