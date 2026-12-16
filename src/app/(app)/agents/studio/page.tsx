import { agentText } from "@/lib/agent-text";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { NoAccess } from "@/components/ui/NoAccess";
import { AgentStudio } from "@/components/agents/AgentStudio";
import { rolesFor } from "@/lib/roles";
import { COMPILE_EXAMPLES } from "@/server/ai/providers/fixtures";
import { db } from "@/server/db";
import { activeAiProvider } from "@/server/ai/client";
import { Forbidden, requireRole } from "@/server/guard";

export const instant = false;

export default async function StudioPage({ searchParams }: { searchParams: Promise<{ agent?: string }> }) {
  await connection();
  let locale = "en";
  try {
    locale = (await requireRole(...rolesFor("agents.manage"))).locale;
  } catch (error) {
    if (error instanceof Forbidden) return <NoAccess />;
    throw error;
  }
  const tr = (text: string, values?: Record<string, string | number>) => agentText(locale, text, values);
  const { agent } = await searchParams;
  const existing = agent ? await db.agentDefinition.findUnique({
    where: { id: agent },
    select: { id: true, builtin: true, versions: { orderBy: { number: "desc" }, take: 1, select: { request: true } } },
  }) : null;
  if (agent && (!existing || existing.builtin)) notFound();
  return (
    <div lang={locale}>
      <PageHeader title={tr("Agent Studio")} />
      {(await activeAiProvider()) === "mock" ? <p role="status" className="mb-4 rounded-control bg-tint p-3 text-sm text-ink">{tr("Mock AI is active. This deterministic demo does not measure a real model.")}</p> : null}
      <AgentStudio locale={locale} examples={COMPILE_EXAMPLES.map(({ request }) => request)} agentId={existing?.id} initialRequest={existing?.versions[0]?.request} />
    </div>
  );
}
