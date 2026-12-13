"use client";

import { agentText } from "@/lib/agent-text";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { applyImportAction, previewImportAction } from "@/app/(app)/agents/import/actions";

export function CsvImportForm({ templates, locale = "en" }: { templates: Record<"employees" | "candidates", readonly string[]>; locale?: string }) {
  const tr = (text: string, values?: Record<string, string | number>) => agentText(locale, text, values);
  const [result, preview, pending] = useActionState(previewImportAction, {});
  const [kind, setKind] = useState<"employees" | "candidates">("employees");
  const summary = result.preview;
  return (
    <div className="space-y-6">
      <form action={preview} className="space-y-4 rounded-card border border-line p-6">
        <div className="space-y-2">
          <label htmlFor="import-kind" className="block font-medium">{tr("Import type")}</label>
          <select id="import-kind" name="kind" value={kind} onChange={(event) => setKind(event.target.value === "candidates" ? "candidates" : "employees")}
            className="w-full max-w-md rounded-control border border-line p-2">
            <option value="employees">{tr("Employees")}</option><option value="candidates">{tr("Candidates")}</option>
          </select>
          <a className="block text-sm text-brand-strong underline underline-offset-4" download={`${kind}.csv`}
            href={`data:text/csv;charset=utf-8,${encodeURIComponent(templates[kind].join(",") + "\r\n")}`}>{tr("Download CSV template")}</a>
        </div>
        <div className="space-y-2">
          <label htmlFor="import-csv" className="block font-medium">{tr("CSV file")}</label>
          <input id="import-csv" required name="csv" type="file" accept=".csv,text/csv" className="w-full max-w-md rounded-control border border-line p-2" />
        </div>
        <Button type="submit" disabled={pending}>{pending ? tr("Checking…") : tr("Preview import")}</Button>
        {result.error && <p role="alert" className="text-danger">{tr(result.error)}</p>}
      </form>
      {summary && (
        <section className="space-y-4 rounded-card border border-line p-6">
          <h2 className="text-lg font-semibold">{result.kind === "employees" ? tr("Employee preview") : tr("Candidate preview")}</h2>
          <p role="status" className="text-sm text-muted">
            {tr("{create} to create · {update} to update · {reject} rejected", summary.counts)}
          </p>
          {summary.errors.length > 0 && <>
            <a className="text-sm text-brand-strong underline underline-offset-4" download="import-errors.csv"
              href={`data:text/csv;charset=utf-8,${encodeURIComponent(summary.errorCsv)}`}>{tr("Download row errors")}</a>
            <ul className="max-h-56 space-y-2 overflow-y-auto text-sm text-danger">
              {summary.errors.map(({ row, reason }) => <li key={row}>{tr("Row {row}", { row })} · {tr(reason)}</li>)}
            </ul>
          </>}
          {summary.counts.create + summary.counts.update > 0 && (
            <ConfirmImport locale={locale} key={summary.token} token={summary.token} validRows={summary.counts.create + summary.counts.update} />
          )}
        </section>
      )}
    </div>
  );
}

function ConfirmImport({ token, validRows, locale }: { token: string; validRows: number; locale: string }) {
  const tr = (text: string, values?: Record<string, string | number>) => agentText(locale, text, values);
  const [result, apply, pending] = useActionState(applyImportAction.bind(null, token), {});
  if (result.applied) {
    return <p role="status" className="text-success">{tr("{create} created · {update} updated · {reject} skipped", result.applied)}</p>;
  }
  return (
    <form action={apply} className="space-y-2">
      <Button type="submit" disabled={pending}>{pending ? tr("Applying…") : tr(validRows === 1 ? "Apply {rows} valid row" : "Apply {rows} valid rows", { rows: validRows })}</Button>
      {result.error && <p role="alert" className="text-danger">{tr(result.error)}</p>}
    </form>
  );
}
