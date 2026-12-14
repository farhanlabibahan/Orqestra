"use client";
import { Check, RotateCcw, UserCheck } from "lucide-react";
import { useState, useTransition } from "react";
import { acceptHandoverAction, assignSuccessorAction, setTaskStateAction, type ExitFormState } from "@/app/(app)/exit/actions";
import { TaskStateChip } from "@/components/exit/Chips";
import { useLocale, useT } from "@/components/i18n/I18nProvider";
import { Button } from "@/components/ui/Button";
import { fmtDate } from "@/lib/format";
import type { TaskView } from "@/server/hr/exit";

export function TaskRow({ caseId, task, candidates }: { caseId: string; task: TaskView; candidates: { id: string; name: string }[] }) {
  const t = useT();
  const locale = useLocale();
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
    <li id={`task-${task.id}`} className="flex flex-col gap-2 py-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-ink">{task.title}</p>
          <p className="text-[13px] text-muted">
            {t("exit.owner", { name: task.ownerName ?? t("exit.unassigned") })}
            {task.dueOn ? ` · ${t("exit.due", { date: fmtDate(task.dueOn, undefined, locale) })}` : ""}
            {handover ? ` · ${t("exit.successor", { name: task.successorName ?? t("exit.not_chosen") })}${task.successorName && !task.successorAcceptedAt ? ` ${t("exit.not_accepted")}` : ""}` : ""}
          </p>
        </div>
        <TaskStateChip state={task.state} accepted={!!task.successorAcceptedAt} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {task.canAssign ? (
          <>
            <select aria-label={t("exit.successor_aria")} value={pick} onChange={(e) => setPick(e.target.value)} className="h-10 rounded-control border border-line bg-surface px-3 text-[15px] outline-none focus:border-brand">
              <option value="">{t("exit.choose_successor")}</option>
              {candidates.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <Button variant="secondary" disabled={pending || !pick || pick === task.successorId} onClick={() => run(() => assignSuccessorAction(caseId, task.id, pick))}>{t("exit.set_successor")}</Button>
          </>
        ) : null}
        {task.canAccept ? <Button leading={<UserCheck size={16} aria-hidden />} disabled={pending} onClick={() => run(() => acceptHandoverAction(caseId, task.id))}>{t("exit.accept_handover")}</Button> : null}
        {task.canDone && task.state === "OPEN" ? <Button variant="secondary" leading={<Check size={16} aria-hidden />} disabled={pending} onClick={() => run(() => setTaskStateAction(caseId, task.id, "DONE"))}>{t("exit.mark_done")}</Button> : null}
        {task.canDone && task.state === "DONE" ? <Button variant="secondary" leading={<RotateCcw size={16} aria-hidden />} disabled={pending} onClick={() => run(() => setTaskStateAction(caseId, task.id, "OPEN"))}>{t("exit.reopen")}</Button> : null}
      </div>
      {error ? <p role="alert" className="text-[13px] text-danger">{error}</p> : null}
    </li>
  );
}
