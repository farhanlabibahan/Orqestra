"use client";
import { Check, RotateCcw, UserCheck } from "lucide-react";
import { useState, useTransition } from "react";
import { acceptHandoverAction, assignSuccessorAction, setTaskStateAction, type ExitFormState } from "@/app/(app)/exit/actions";
import { TaskStateChip } from "@/components/exit/Chips";
import { Button } from "@/components/ui/Button";
import { fmtDate } from "@/lib/format";
import type { TaskView } from "@/server/hr/exit";

export function TaskRow({ caseId, task, candidates }: { caseId: string; task: TaskView; candidates: { id: string; name: string }[] }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [pick, setPick] = useState(task.successorId ?? "");
  const run = (fn: () => Promise<ExitFormState>) =>
    start(async () => {
      const r = await fn();
      setError(r.error ?? null);
    });
  const handover = task.kind === "HANDOVER";

  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-ink">{task.title}</p>
          <p className="text-[13px] text-muted">
            Owner: {task.ownerName ?? "Unassigned"}
            {task.dueOn ? ` · Due ${fmtDate(task.dueOn)}` : ""}
            {handover ? ` · Successor: ${task.successorName ?? "Not chosen"}${task.successorName && !task.successorAcceptedAt ? " (not yet accepted)" : ""}` : ""}
          </p>
        </div>
        <TaskStateChip state={task.state} accepted={!!task.successorAcceptedAt} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {task.canAssign ? (
          <>
            <select aria-label="Successor" value={pick} onChange={(e) => setPick(e.target.value)} className="h-10 rounded-control border border-line bg-surface px-3 text-[15px] outline-none focus:border-brand">
              <option value="">Choose a successor</option>
              {candidates.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <Button variant="secondary" disabled={pending || !pick || pick === task.successorId} onClick={() => run(() => assignSuccessorAction(caseId, task.id, pick))}>Set successor</Button>
          </>
        ) : null}
        {task.canAccept ? <Button leading={<UserCheck size={16} aria-hidden />} disabled={pending} onClick={() => run(() => acceptHandoverAction(caseId, task.id))}>Accept handover</Button> : null}
        {task.canDone && task.state === "OPEN" ? <Button variant="secondary" leading={<Check size={16} aria-hidden />} disabled={pending} onClick={() => run(() => setTaskStateAction(caseId, task.id, "DONE"))}>Mark done</Button> : null}
        {task.canDone && task.state === "DONE" ? <Button variant="secondary" leading={<RotateCcw size={16} aria-hidden />} disabled={pending} onClick={() => run(() => setTaskStateAction(caseId, task.id, "OPEN"))}>Reopen</Button> : null}
      </div>
      {error ? <p role="alert" className="text-[13px] text-danger">{error}</p> : null}
    </li>
  );
}
