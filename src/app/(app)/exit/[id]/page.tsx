import { AlertTriangle, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ExitStateChip } from "@/components/exit/Chips";
import { CloseCase } from "@/components/exit/CloseCase";
import { TaskRow } from "@/components/exit/TaskRow";
import { Card } from "@/components/ui/Card";
import { NoAccess } from "@/components/ui/NoAccess";
import { KIND_ORDER } from "@/lib/exit-rules";
import { fmtDate } from "@/lib/format";
import { getExitCase } from "@/server/hr/exit";
import { allowed } from "@/server/page-access";
import { getLocale, getT } from "@/server/i18n";

export const instant = false;

const KIND_LABEL = { HANDOVER: "exit.kind_handover", ACCESS: "exit.kind_access", ASSET: "exit.kind_asset", KNOWLEDGE: "exit.kind_knowledge" } as const;

export default async function ExitCasePage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const t = await getT();
  const locale = await getLocale();
  if (!(await allowed("exit.view"))) return <NoAccess />;
  const { id } = await params;
  const c = await getExitCase(id);
  if (!c) notFound();
  const pct = c.total === 0 ? 0 : Math.round((c.done / c.total) * 100);
  const reason = t(`exit.reason_${c.reasonCode}`);
  const wd = c.warning.workingDaysLeft;
  const when = wd === 0 ? t("exit.when_today") : t(wd === 1 ? "exit.when_days_one" : "exit.when_days_other", { n: wd });

  return (
    <div className="flex flex-col gap-6">
      <Link href="/exit" className="inline-flex items-center gap-1.5 text-[14px] text-brand-strong"><ArrowLeft size={16} aria-hidden /> {t("exit.cases")}</Link>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-semibold leading-9 text-ink">{c.name}</h1>
          <p className="text-muted">{t("exit.detail_line", { title: c.title, reason, date: fmtDate(c.lastWorkingDay, undefined, locale) })}</p>
        </div>
        <ExitStateChip state={c.state} />
      </header>

      {c.warning.warn ? (
        <div role="alert" className="flex items-start gap-3 rounded-card border border-warning bg-surface p-4">
          <AlertTriangle size={20} className="mt-0.5 text-warning" aria-hidden />
          <p className="text-ink">
            {t(c.warning.pending === 1 ? "exit.warn_one" : "exit.warn_other", { n: c.warning.pending, when })}
          </p>
        </div>
      ) : null}

      <div>
        <div className="mb-1.5 flex items-center justify-between text-[13px] text-muted">
          <span>{c.canSeeAll ? t("exit.progress") : t("exit.your_tasks")}</span>
          <span className="tabular-nums">{t("exit.done_of_total", { done: c.done, total: c.total })}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-tint" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={t("exit.col_tasks_done")}>
          <div className="h-full bg-brand" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {c.tasks.length === 0 ? (
        <Card><p className="text-muted">{t("exit.no_tasks")}</p></Card>
      ) : (
        KIND_ORDER.map((kind) => {
          const rows = c.tasks.filter((x) => x.kind === kind);
          if (rows.length === 0) return null;
          return (
            <Card key={kind}>
              <h2 className="mb-2 text-[18px] font-semibold text-ink">{t(KIND_LABEL[kind])}</h2>
              <ul className="divide-y divide-line">
                {rows.map((x) => <TaskRow key={x.id} caseId={c.id} task={x} candidates={c.candidates} />)}
              </ul>
            </Card>
          );
        })
      )}

      {c.canClose ? <CloseCase caseId={c.id} openHandovers={c.openHandovers} openOther={c.openOther} /> : null}
    </div>
  );
}
