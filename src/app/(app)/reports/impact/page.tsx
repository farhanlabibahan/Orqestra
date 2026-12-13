import { ADMIN_ROLES } from "@/lib/roles";
import { agentText } from "@/lib/agent-text";
import { connection } from "next/server";
import { Button } from "@/components/ui/Button";
import { NoAccess } from "@/components/ui/NoAccess";
import { PageHeader } from "@/components/ui/PageHeader";
import { ImpactError, IMPACT_LABELS, impactReport, type ImpactInput } from "@/server/agents/impact";
import { Forbidden, requireRole } from "@/server/guard";

export const instant = false;
const field = "block w-full rounded-control border border-line bg-surface p-2 text-ink";

export default async function ImpactPage({ searchParams }: { searchParams: Promise<ImpactInput> }) {
  await connection();
  const input = await searchParams;
  let locale = "en";
  const tr = (text: string, values?: Record<string, string | number>) => agentText(locale, text, values);
  let report;
  try {
    locale = (await requireRole(...ADMIN_ROLES)).locale;
    report = await impactReport(input);
  } catch (error) {
    if (error instanceof Forbidden) return <NoAccess />;
    if (error instanceof ImpactError) return (
      <div>
        <PageHeader title={tr("Impact")} description={tr(error.message)} />
        <a href="/reports/impact" className="text-brand-strong underline underline-offset-4">{tr("Use the last 30 completed days")}</a>
      </div>
    );
    throw error;
  }
  const csv = new URLSearchParams({ from: report.from, to: report.to });
  if (report.adminHours !== null) csv.set("adminHours", String(report.adminHours));
  return (
    <div lang={locale} className="space-y-6">
      <div className="flex flex-wrap justify-between gap-4">
        <PageHeader title={tr("Impact")} description={tr("Pilot metrics and their sample sizes for the selected period.")} />
        <a href={`/reports/impact/export?${csv}`} download className="h-fit rounded-control border border-line px-4 py-2 text-sm font-medium text-brand-strong hover:bg-tint">{tr("Download CSV")}</a>
      </div>
      <form className="flex flex-wrap items-end gap-4 rounded-card border border-line p-4">
        <label className="space-y-1 text-sm font-medium">{tr("From")}<input type="date" name="from" defaultValue={report.from} required className={field} /></label>
        <label className="space-y-1 text-sm font-medium">{tr("Through")}<input type="date" name="to" defaultValue={report.to} required className={field} /></label>
        <label className="space-y-1 text-sm font-medium">{tr("Self-reported weekly admin hours")}
          <input type="number" name="adminHours" min="0" step="any" defaultValue={report.adminHours ?? ""} className={field} />
        </label>
        <Button type="submit">{tr("Apply period")}</Button>
      </form>
      <div tabIndex={0} role="region" aria-label={tr("Impact")} className="overflow-x-auto rounded-card border border-line bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="bg-bg text-muted"><tr>
            {["Metric", "Result", "Sample size", "Measurement"].map((label) => <th key={label} scope="col" className="px-4 py-3">{tr(label)}</th>)}
          </tr></thead>
          <tbody className="divide-y divide-line">
            {report.metrics.map(({ id, value, unit, sample, basis }) => (
              <tr key={id} className="align-top">
                <th scope="row" className="px-4 py-4 font-semibold">{tr(IMPACT_LABELS[id - 1])}</th>
                <td className="whitespace-nowrap px-4 py-4 tabular-nums">{value === null ? tr("No data") : `${value.toLocaleString(locale === "bn" ? "bn-BD" : "en-GB", { maximumFractionDigits: 2 })}${unit === "%" ? unit : ` ${tr(unit)}`}`}</td>
                <td className="px-4 py-4 tabular-nums">{sample ?? "—"}</td>
                <td className="px-4 py-4 text-muted">{tr(basis)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-muted">{tr("KPI 1 and pilot baselines are self-reported from short forms or interviews.")}</p>
    </div>
  );
}
