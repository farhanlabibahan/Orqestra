import { AlertTriangle, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ExitStateChip } from "@/components/exit/Chips";
import { CloseCase } from "@/components/exit/CloseCase";
import { TaskRow } from "@/components/exit/TaskRow";
import { Card } from "@/components/ui/Card";
import { NoAccess } from "@/components/ui/NoAccess";
import { KIND_ORDER, REASONS } from "@/lib/exit-rules";
import { fmtDate } from "@/lib/format";
import { getExitCase } from "@/server/hr/exit";
import { allowed } from "@/server/page-access";

export const instant = false;

const KIND_LABEL = { HANDOVER: "Handover", ACCESS: "Access", ASSET: "Assets", KNOWLEDGE: "Knowledge" } as const;

export default async function ExitCasePage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  if (!(await allowed("exit.view"))) return <NoAccess />;
  const { id } = await params;
  const c = await getExitCase(id);
  if (!c) notFound();
  const pct = c.total === 0 ? 0 : Math.round((c.done / c.total) * 100);
  const reason = REASONS.find((r) => r.code === c.reasonCode)?.label ?? c.reasonCode;

  return (
    <div className="flex flex-col gap-6">
      <Link href="/exit" className="inline-flex items-center gap-1.5 text-[14px] text-brand-strong"><ArrowLeft size={16} aria-hidden /> Exit cases</Link>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-semibold leading-9 text-ink">{c.name}</h1>
          <p className="text-muted">{c.title} · {reason} · last working day {fmtDate(c.lastWorkingDay)}</p>
        </div>
        <ExitStateChip state={c.state} />
      </header>

      {c.warning.warn ? (
        <div role="alert" className="flex items-start gap-3 rounded-card border border-warning bg-surface p-4">
          <AlertTriangle size={20} className="mt-0.5 text-warning" aria-hidden />
          <p className="text-ink">
            {c.warning.pending} {c.warning.pending === 1 ? "handover has" : "handovers have"} no accepted successor, and the last working day is {c.warning.workingDaysLeft === 0 ? "today or past" : `${c.warning.workingDaysLeft} working ${c.warning.workingDaysLeft === 1 ? "day" : "days"} away`}.
          </p>
        </div>
      ) : null}

      <div>
        <div className="mb-1.5 flex items-center justify-between text-[13px] text-muted">
          <span>{c.canSeeAll ? "Progress" : "Your tasks"}</span>
          <span className="tabular-nums">{c.done} of {c.total} done</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-tint" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Tasks done">
          <div className="h-full bg-brand" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {c.tasks.length === 0 ? (
        <Card><p className="text-muted">No tasks to show.</p></Card>
      ) : (
        KIND_ORDER.map((kind) => {
          const rows = c.tasks.filter((t) => t.kind === kind);
          if (rows.length === 0) return null;
          return (
            <Card key={kind}>
              <h2 className="mb-2 text-[18px] font-semibold text-ink">{KIND_LABEL[kind]}</h2>
              <ul className="divide-y divide-line">
                {rows.map((t) => <TaskRow key={t.id} caseId={c.id} task={t} candidates={c.candidates} />)}
              </ul>
            </Card>
          );
        })
      )}

      {c.canClose ? <CloseCase caseId={c.id} openHandovers={c.openHandovers} openOther={c.openOther} /> : null}
    </div>
  );
}
