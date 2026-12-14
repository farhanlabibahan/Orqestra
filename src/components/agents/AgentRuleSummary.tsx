import { agentText } from "@/lib/agent-text";
import type { RenderedProposal } from "@/server/agents/proposals";

export function AgentRuleSummary({ rule, assumptions, unsupported, promptVersion, locale = "en" }: {
  rule: string[][];
  assumptions: string[];
  unsupported: string[];
  promptVersion: string;
  locale?: string;
}) {
  const tr = (text: string, values?: Record<string, string | number>) => agentText(locale, text, values);
  return (
    <div className="space-y-4 rounded-card border border-line bg-surface p-6">
      {promptVersion.startsWith("compile-agent-") && <span className="inline-flex rounded-full bg-tint px-2.5 py-0.5 text-xs font-medium text-brand-strong">{tr("AI-assisted")} · {promptVersion}</span>}
      {assumptions.length > 0 && (
        <div><h3 className="font-semibold">{tr("Assumptions")}</h3><ul className="ml-5 list-disc text-muted">{assumptions.map((item, i) => <li key={i}>{tr(item)}</li>)}</ul></div>
      )}
      {unsupported.length > 0 && (
        <div><h3 className="font-semibold">{tr("Not supported")}</h3><ul className="ml-5 list-disc text-muted">{unsupported.map((item, i) => <li key={i}>{tr(item)}</li>)}</ul></div>
      )}
      <dl className="space-y-3 text-sm">
        {rule.map(([label, value]) => <div key={label}><dt className="font-semibold">{label}</dt><dd className="text-muted first-letter:uppercase">{value}</dd></div>)}
      </dl>
    </div>
  );
}

export function DryRunSample({ matched, overflow, rows, recipientNames, locale = "en" }: {
  matched: number;
  overflow: number;
  rows: RenderedProposal[];
  recipientNames: Record<string, string>;
  locale?: string;
}) {
  const tr = (text: string, values?: Record<string, string | number>) => agentText(locale, text, values);
  return (
    <section className="space-y-3" aria-label={tr("Dry-run results")}>
      <h2 className="text-lg font-semibold">{tr("Dry-run results")}</h2>
      <p className="text-sm text-muted">
        {tr(matched === 1 ? "{matched} matching record. Showing {shown}." : "{matched} matching records. Showing {shown}.", { matched, shown: rows.length })}
        {overflow > 0 && ` ${tr("{count} exceed the per-run limit.", { count: overflow })}`}
      </p>
      {rows.length > 0 && (
        <div tabIndex={0} role="region" aria-label={tr("Dry-run results")} className="overflow-x-auto rounded-card border border-line">
          <table className="w-full text-left text-sm">
            <thead className="bg-bg text-muted"><tr>
              <th scope="col" className="px-4 py-3">{tr("Proposed message")}</th>
              <th scope="col" className="px-4 py-3">{tr("Recipient")}</th>
            </tr></thead>
            <tbody className="divide-y divide-line">
              {rows.map((item) => <tr key={item.subjectId}>
                <td className="px-4 py-3"><span className="font-medium">{item.title}</span><p className="text-muted">{item.body}</p></td>
                <td className="px-4 py-3">{item.recipientUserIds.map((id) => recipientNames[id] ?? tr("Unavailable user")).join(", ") || tr("No recipient")}</td>
              </tr>)}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
