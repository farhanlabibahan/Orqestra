"use client";
import { Play } from "lucide-react";
import { useState, useTransition } from "react";
import { runRetentionAction, type RetentionState } from "@/app/(app)/settings/data/actions";
import { Button } from "@/components/ui/Button";

export function RunRetention() {
  const [state, setState] = useState<RetentionState>({});
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-3">
      <div>
        <Button variant="secondary" disabled={pending} leading={<Play size={16} aria-hidden />} onClick={() => start(async () => setState(await runRetentionAction()))}>
          {pending ? "Running" : "Run retention now"}
        </Button>
      </div>
      {state.error ? <p role="alert" className="text-[13px] text-danger">{state.error}</p> : null}
      {state.summary ? (
        <p role="status" className="text-ink">
          Looked at {state.summary.considered} {state.summary.considered === 1 ? "application" : "applications"}; anonymised {state.summary.anonymised}.
        </p>
      ) : null}
    </div>
  );
}
