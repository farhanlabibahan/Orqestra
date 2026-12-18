import { agentText } from "@/lib/agent-text";
import Link from "next/link";
import { connection } from "next/server";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { NoAccess } from "@/components/ui/NoAccess";
import { StatusPill } from "@/components/ui/Status";
import { AgentFormAction } from "@/components/agents/AgentFormAction";
import { rolesFor } from "@/lib/roles";
import { db } from "@/server/db";
import { Forbidden, requireRole } from "@/server/guard";
import { getPolicy } from "@/server/hr/policy";
import { readVersionDetails } from "@/server/agents/versions";
import { changeAgentPause } from "./actions";

const labels = { DRAFT: "Draft", PUBLISHED: "Published", PAUSED: "Paused", RETIRED: "Retired" };
export const instant = false;

export default async function AgentsPage() {
  await connection();
  let locale = "en";
  try {
    locale = (await requireRole(...rolesFor("agents.manage"))).locale;
  } catch (error) {
    if (error instanceof Forbidden) return <NoAccess />;
    throw error;
  }
  const tr = (text: string, values?: Record<string, string | number>) => agentText(locale, text, values);
  const [agents, counts, policy] = await Promise.all([
    db.agentDefinition.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      include: {
        runs: { where: { dryRun: false }, orderBy: { startedAt: "desc" }, take: 1 },
        versions: { orderBy: { number: "desc" }, take: 1 },
      },
    }),
    db.agentProposal.groupBy({ by: ["agentId", "state"], where: { state: { in: ["ACCEPTED", "DISMISSED"] } }, _count: true }),
    getPolicy(),
  ]);
  const byAgent = new Map(counts.map((count) => [`${count.agentId}:${count.state}`, count._count]));
  const date = new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: policy.timezone });
  return (
    <div lang={locale}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader title={tr("Agents")} />
        <div className="flex items-center gap-4">
          <Link href="/reports/impact" className="text-sm text-brand-strong underline underline-offset-4">{tr("Impact report")}</Link>
          <Link href="/agents/import" className="text-sm text-brand-strong underline underline-offset-4">{tr("CSV import")}</Link>
          <Link href="/agents/integrations" className="text-sm text-brand-strong underline underline-offset-4">{tr("Integrations")}</Link>
          <Link href="/agents/studio" className="inline-flex h-10 items-center gap-2 rounded-control bg-action px-4 font-medium text-on-action hover:bg-action-hover">
            <Plus size={16} aria-hidden /> {tr("Create agent")}
          </Link>
        </div>
      </div>
      {agents.length === 0 ? (
        <p className="rounded-card border border-line p-6 text-muted">{tr("Create your first agent to start reviewing proposals.")}</p>
      ) : (
        <div tabIndex={0} role="region" aria-label={tr("Agents")} className="overflow-x-auto rounded-card border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="bg-bg text-[11px] uppercase tracking-wide text-muted">
              <tr>
                {["Agent", "Status", "Last run", "Accepted", "Dismissed", "Actions"].map((heading) => (
                  <th key={heading} scope="col" className="px-4 py-3 font-semibold">{tr(heading)}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {agents.map((agent) => {
                const latest = agent.versions[0];
                const lastRun = agent.runs[0];
                const review = latest && !latest.publishedAt && readVersionDetails(latest.assumptions, agent.authorId);
                const paused = agent.status === "PAUSED";
                return (
                  <tr key={agent.id} className="align-top hover:bg-bg">
                    <th scope="row" className="px-4 py-4 font-semibold text-ink">
                      {agent.name}
                      {agent.builtin && <span className="mt-1 block text-xs font-normal text-muted">{tr("Built in")}</span>}
                    </th>
                    <td className="px-4 py-4">
                      <StatusPill tone={agent.status === "PUBLISHED" ? "success" : paused ? "warning" : "neutral"}>
                        {review && review.reviewState === "in_review" && agent.status === "DRAFT" ? tr("In review") : tr(labels[agent.status])}
                      </StatusPill>
                    </td>
                    <td className="px-4 py-4 text-muted">
                      {lastRun ? date.format(lastRun.startedAt) : tr("Never")}
                      {lastRun?.status === "FAILED" && (
                        <p className="mt-1 text-danger">{tr("Failed")}. {tr(lastRun.error ?? "Run failed.")}</p>
                      )}
                    </td>
                    <td className="px-4 py-4 tabular-nums">{byAgent.get(`${agent.id}:ACCEPTED`) ?? 0}</td>
                    <td className="px-4 py-4 tabular-nums">{byAgent.get(`${agent.id}:DISMISSED`) ?? 0}</td>
                    <td className="space-y-2 px-4 py-4">
                      {latest && (
                        <Link href={`/agents/review/${latest.id}`} className="block text-brand-strong underline underline-offset-4">
                          {review && review.reviewState === "in_review" ? tr("Review version") : tr("View version")}
                        </Link>
                      )}
                      {(paused || agent.status === "PUBLISHED") && (
                        <AgentFormAction locale={locale}
                          action={changeAgentPause.bind(null, agent.id, !paused)}
                          label={tr(paused ? "Resume" : "Pause")}
                          pendingLabel={tr(paused ? "Resuming…" : "Pausing…")}
                        />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
