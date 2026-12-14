import type { AgentRun } from "@prisma/client";
import { db } from "@/server/db";
import { emit } from "@/server/events";

export async function recordAgentRunEvents(actorId: string | null, run: AgentRun) {
  await emit(actorId, "agent.run", "AgentRun", run.id, {
    matched: run.matched, created: run.created, status: run.status, dryRun: run.dryRun,
  });
  if (!run.created) return;
  const proposals = await db.agentProposal.findMany({ where: { runId: run.id }, select: { id: true } });
  for (const proposal of proposals) {
    await emit(actorId, "agent.proposal.created", "AgentProposal", proposal.id, { runId: run.id });
  }
}
