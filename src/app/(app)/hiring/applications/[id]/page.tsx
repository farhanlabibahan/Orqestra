import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { AlertTriangle, FileText } from "lucide-react";
import { EvidencePanel } from "@/components/hiring/EvidencePanel";
import { PasteTextForm } from "@/components/hiring/PasteTextForm";
import { StageChip } from "@/components/hiring/StageChip";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusPill } from "@/components/ui/Status";
import { auth } from "@/server/auth";
import { getLatestEvaluation, hasActiveConsent, EVIDENCE_MSG } from "@/server/evidence";
import { orRedirect } from "@/server/hiring/access";
import { getApplication } from "@/server/hiring/documents";
import { formatDhaka } from "@/server/hiring/format";
import { MSG, textStateOf } from "@/server/hiring/intake";

export const instant = false;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const app = await orRedirect(() => getApplication(id));
  if (!app) notFound();
  const session = await auth();
  const role = session?.user?.role;
  const canEdit = role === "RECRUITER" || role === "ADMIN" || role === "OWNER";
  const evaluation = await getLatestEvaluation(id);
  const hasText = app.documents.some((d) => d.text && d.text.trim().length > 0);
  const canRun = !hasActiveConsent(app.consents)
    ? { ok: false as const, reason: EVIDENCE_MSG.noConsent }
    : !hasText
      ? { ok: false as const, reason: EVIDENCE_MSG.noText }
      : { ok: true as const };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader title={app.candidate.name} />
        <StageChip stage={app.stage} />
      </div>

      <Card>
        <dl className="grid gap-x-8 gap-y-3 text-[15px] sm:grid-cols-2">
          <div><dt className="text-[13px] text-muted">Job</dt><dd><Link className="text-ink underline" href={`/hiring/jobs/${app.job.id}`}>{app.job.title}</Link></dd></div>
          <div><dt className="text-[13px] text-muted">Applied</dt><dd className="text-ink">{formatDhaka(app.createdAt, true)}</dd></div>
          <div><dt className="text-[13px] text-muted">Email</dt><dd className="text-ink">{app.candidate.email}</dd></div>
          <div><dt className="text-[13px] text-muted">Phone</dt><dd className="text-ink">{app.candidate.phone ?? "Not given"}</dd></div>
          <div><dt className="text-[13px] text-muted">Source</dt><dd className="text-ink">{app.source ?? "Not recorded"}</dd></div>
        </dl>
      </Card>

      <Card>
        <h2 className="mb-3 text-[18px] font-semibold text-ink">Consent</h2>
        {app.consents.length === 0 ? (
          <StatusPill tone="danger">No consent on record</StatusPill>
        ) : (
          <ul className="space-y-2">
            {app.consents.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 text-[15px] text-ink">
                {c.withdrawnAt ? <StatusPill tone="danger">Withdrawn {formatDhaka(c.withdrawnAt)}</StatusPill> : <StatusPill tone="success">Granted</StatusPill>}
                <span>{formatDhaka(c.grantedAt, true)}</span>
                <span className="text-muted">Purpose: {c.purpose}. Notice version {c.noticeVersion}.</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <EvidencePanel
        applicationId={app.id}
        evaluation={evaluation}
        documents={app.documents.map((d) => ({ id: d.id, filename: d.filename, text: d.text }))}
        formatDate={(d) => formatDhaka(d, true)}
        canEdit={canEdit}
        canRun={canRun}
      />

      <section className="space-y-4">
        <h2 className="text-[18px] font-semibold text-ink">Documents</h2>
        {app.documents.length === 0 ? <Card><p className="text-ink">No documents.</p></Card> : null}
        {app.documents.map((d) => {
          const state = d.kind === "resume" ? textStateOf(d.text) : "ok";
          return (
            <Card key={d.id}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-medium text-ink">
                  <FileText size={16} aria-hidden /> {d.filename}
                </span>
                <span className="text-[13px] text-muted">
                  {d.kind === "resume" ? "Résumé" : d.kind === "cover" ? "Cover note" : "Other"} · {d._count.chunks} text chunks · {formatDhaka(d.createdAt)}
                </span>
              </div>
              {state !== "ok" ? (
                <p role="status" className="mt-3 flex items-start gap-2 text-[14px] text-warning">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden />
                  {state === "failed" ? MSG.textFailed : MSG.lowText}
                </p>
              ) : null}
              {d.text ? (
                <pre tabIndex={0} aria-label={`Text of ${d.filename}`} className="mt-3 max-h-80 overflow-y-auto whitespace-pre-wrap rounded-control bg-tint p-4 font-sans text-[14px] text-ink">{d.text}</pre>
              ) : null}
              {canEdit && state !== "ok" ? <PasteTextForm documentId={d.id} hasText={Boolean(d.text)} /> : null}
            </Card>
          );
        })}
      </section>
    </div>
  );
}
