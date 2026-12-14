import { agentText } from "@/lib/agent-text";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { AgentFormAction } from "@/components/agents/AgentFormAction";
import { AgentRuleSummary, DryRunSample } from "@/components/agents/AgentRuleSummary";
import { NoAccess } from "@/components/ui/NoAccess";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusPill } from "@/components/ui/Status";
import { rolesFor } from "@/lib/roles";
import { AgentSpecSchema, type AgentSpec } from "@/lib/agent-spec";
import { db } from "@/server/db";
import { Forbidden, requireRole } from "@/server/guard";
import { lookupRecipientNames, readDryRunSample } from "@/server/agents/proposals";
import { renderSpec } from "@/server/agents/render-spec";
import { readVersionDetails, recentDryRunWhere } from "@/server/agents/versions";
import { copyBuiltinAgentAction, decideAgentVersion, refreshAgentDryRun, runPublishedAgent, submitAgentReview } from "../../actions";

export const instant = false;

const compared: { field: keyof AgentSpec; label: string }[] = [
  { field: "name", label: "Name" }, { field: "job", label: "Purpose" }, { field: "source", label: "Records" },
  { field: "scope", label: "Departments" }, { field: "trigger", label: "Schedule" },
  { field: "conditions", label: "Conditions" }, { field: "output", label: "Proposal" }, { field: "limits", label: "Limits" },
];

export default async function ReviewPage({ params }: { params: Promise<{ versionId: string }> }) {
  await connection();
  let actor;
  try {
    actor = await requireRole(...rolesFor("agents.manage"));
  } catch (error) {
    if (error instanceof Forbidden) return <NoAccess />;
    throw error;
  }
  const locale = actor.locale;
  const tr = (text: string, values?: Record<string, string | number>) => agentText(locale, text, values);
  const { versionId } = await params;
  const version = await db.agentVersion.findUnique({
    where: { id: versionId },
    include: { agent: { include: { versions: { take: 1, orderBy: { number: "desc" }, select: { id: true } } } } },
  });
  if (!version) notFound();
  const spec = AgentSpecSchema.safeParse(version.spec);
  if (!spec.success) return <PageHeader title={tr("Agent version unavailable")} description={tr("The saved rule has invalid data.")} />;
  const [previous, dry, recent, active, lastRun] = await Promise.all([
    db.agentVersion.findFirst({ where: { agentId: version.agentId, number: { lt: version.number } }, orderBy: { number: "desc" }, select: { spec: true, number: true } }),
    db.agentRun.findFirst({ where: { versionId, dryRun: true, status: "SUCCEEDED" }, orderBy: { finishedAt: "desc" } }),
    db.agentRun.findFirst({ where: recentDryRunWhere(versionId), select: { id: true } }),
    db.agentVersion.findFirst({ where: { agentId: version.agentId, publishedAt: { not: null } }, orderBy: { number: "desc" }, select: { id: true } }),
    db.agentRun.findFirst({ where: { versionId, dryRun: false }, orderBy: { startedAt: "desc" } }),
  ]);
  const before = AgentSpecSchema.safeParse(previous?.spec);
  const changes = before.success ? compared.filter(({ field }) => JSON.stringify(before.data[field]) !== JSON.stringify(spec.data[field])) : [];
  const details = readVersionDetails(version.assumptions, version.agent.authorId);
  const author = actor.id === details.authorId;
  const currentDraft = !version.publishedAt && version.agent.versions[0]?.id === versionId &&
    details.reviewState !== "rejected" && version.agent.status !== "RETIRED" && !version.agent.builtin;
  const inReview = currentDraft && details.reviewState === "in_review";
  const publishReason = author ? "A different admin must approve." : !recent ? "A successful dry run is required within 24 hours." : undefined;
  const sample = readDryRunSample(dry?.summary ?? null);
  return (
    <div lang={locale} className="space-y-6">
      <Link href="/agents" className="text-sm text-brand-strong underline underline-offset-4">{tr("Back to agents")}</Link>
      <PageHeader title={spec.data.name} description={tr("Version {number}", { number: version.number })} />
      <StatusPill tone={version.publishedAt ? "success" : details.reviewState === "rejected" ? "danger" : "neutral"}>
        {tr(version.publishedAt ? "Published" : details.reviewState === "rejected" ? "Rejected" : inReview ? "In review" : "Draft")}
      </StatusPill>
      {details.reviewNote && <p className="rounded-control bg-tint p-4">{details.reviewNote}</p>}
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">{tr("Original request")}</h2>
          <p className="rounded-card border border-line p-6 text-muted">{version.request}</p>
          <h2 className="text-lg font-semibold">{tr("Changes from the previous version")}</h2>
          {!before.success ? <p className="text-sm text-muted">{tr("This is the first version.")}</p> :
            changes.length === 0 ? <p className="text-sm text-muted">{tr("The rule is unchanged from version {number}.", { number: previous?.number ?? "" })}</p> :
              <ul className="space-y-2">{changes.map(({ field, label }) => (
                <li key={field}><details className="rounded-control border border-line px-3 py-2">
                  <summary className="cursor-pointer font-medium">{tr(label)}</summary>
                  <dl className="mt-2 space-y-1 text-sm">
                    <dt className="font-medium">{tr("Previous")}</dt><dd className="break-words text-muted">{JSON.stringify(before.data[field]) ?? tr("None")}</dd>
                    <dt className="font-medium">{tr("Current")}</dt><dd className="break-words text-muted">{JSON.stringify(spec.data[field]) ?? tr("None")}</dd>
                  </dl>
                </details></li>
              ))}</ul>}
        </section>
        <AgentRuleSummary locale={locale} rule={renderSpec(spec.data, locale)} {...details} />
      </div>
      {dry && <DryRunSample locale={locale} matched={dry.matched} overflow={dry.overflow} rows={sample} recipientNames={await lookupRecipientNames(db, sample)} />}
      {currentDraft && author && <div className="flex flex-wrap gap-3">
        <AgentFormAction locale={locale} action={refreshAgentDryRun.bind(null, versionId)} label={tr("Run dry run")} pendingLabel={tr("Running preview…")} />
        {!inReview && <AgentFormAction locale={locale} action={submitAgentReview.bind(null, versionId)} label={tr("Submit for review")} pendingLabel={tr("Submitting…")} />}
      </div>}
      {inReview && <section aria-label={tr("Review actions")} className="space-y-4 rounded-card border border-line p-6">
        <div className="flex flex-wrap items-center gap-3">
          <AgentFormAction locale={locale} action={decideAgentVersion.bind(null, "publish", versionId)}
            label={tr("Publish version")} pendingLabel={tr("Publishing…")} variant="primary" disabled={!!publishReason} describedBy={publishReason ? "publish-reason" : undefined} />
          {publishReason && <p id="publish-reason" className="text-sm text-muted">{tr(publishReason)}</p>}
        </div>
        {!author && <AgentFormAction locale={locale} action={decideAgentVersion.bind(null, "reject", versionId)} label={tr("Reject version")} pendingLabel={tr("Rejecting…")} variant="destructive">
          <label className="block text-sm font-medium" htmlFor="reject-note">{tr("Reason for rejection")}</label>
          <textarea id="reject-note" name="note" rows={2} required maxLength={1_000} className="w-full rounded-control border border-line p-2" />
        </AgentFormAction>}
      </section>}
      {active?.id === versionId && version.agent.status === "PUBLISHED" && (
        <AgentFormAction locale={locale} action={runPublishedAgent.bind(null, versionId)} label={tr("Run agent")} pendingLabel={tr("Running…")} variant="primary" />
      )}
      {lastRun && <p role="status" className="text-sm text-muted">
        {lastRun.status === "FAILED" ? tr(lastRun.error ?? "Run failed.") : tr("Last run matched {matched} and created {created} proposals.", { matched: lastRun.matched, created: lastRun.created })}
      </p>}
      {!version.agent.builtin && version.agent.status !== "RETIRED" && (
        <Link href={`/agents/studio?agent=${version.agentId}`} className="inline-block text-sm text-brand-strong underline underline-offset-4">{tr("Create a new version")}</Link>
      )}
      {version.agent.builtin && version.publishedAt && (
        <AgentFormAction locale={locale} action={copyBuiltinAgentAction.bind(null, version.agentId)} label={tr("Copy to draft")} pendingLabel={tr("Copying…")} />
      )}
    </div>
  );
}
