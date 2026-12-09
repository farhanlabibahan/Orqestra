"use client";
import { useState, useTransition } from "react";
import { cancelLeaveAction } from "@/app/(app)/leave/actions";

export function CancelButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" disabled={pending} onClick={() => start(async () => { const r = await cancelLeaveAction(id); if (r.error) setError(r.error); })} className="text-[13px] text-muted underline-offset-4 hover:text-danger hover:underline disabled:opacity-50">
        {pending ? "Cancelling" : "Cancel"}
      </button>
      {error ? <span role="alert" className="text-[13px] text-danger">{error}</span> : null}
    </span>
  );
}
