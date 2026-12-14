import type { AgentSpec } from "@/lib/agent-spec";
import { db } from "@/server/db";
import { readStageAgeRules, type StageAgeRules } from "./stage-age";

const STAGES = ["APPLIED", "SCREEN", "INTERVIEW", "OFFER"] as const;
const stageId = (stage: typeof STAGES[number]) => `system-stage-age-${stage.toLowerCase()}`;

function stageSpec(stage: typeof STAGES[number], days: number): AgentSpec {
  return {
    version: 1, name: `Stage-age finding for ${stage.toLowerCase()}`,
    job: "Flag applications that have stayed in an open stage beyond its configured age.",
    source: "application", trigger: { kind: "schedule", frequency: "daily", at: "08:00" },
    conditions: [{ field: "stage", op: "eq", value: stage }, { field: "stageChangedAt", op: "older_than_days", value: days }],
    output: {
      kind: "finding", severity: "attention", recipient: { role: "OWNER" },
      title: "Review a stuck application",
      body: `An application for {{job.title}} has been in {{application.stage}} for over ${days} days.`,
    },
    limits: { maxPerRun: 50, maxRemindersPerDay: 50 },
  };
}

/** Mirror configured stage cutoffs into versioned system rules. The standard executor creates the findings. */
export async function synchronizeStageAgeAgents(rules: StageAgeRules = readStageAgeRules()) {
  await db.$transaction(async (tx) => {
    const agents = await tx.agentDefinition.findMany({
      where: { id: { in: STAGES.map(stageId) }, builtin: true },
      select: { id: true, status: true, versions: { orderBy: { number: "desc" }, take: 1, select: { number: true, assumptions: true } } },
    });
    for (const stage of STAGES) {
      const id = stageId(stage);
      const previous = agents.find((agent) => agent.id === id);
      const days = rules[stage];
      if (!days) {
        if (previous && previous.status !== "RETIRED") await tx.agentDefinition.update({ where: { id }, data: { status: "RETIRED" } });
        continue;
      }
      const latest = previous?.versions[0];
      const spec = stageSpec(stage, days);
      const request = `Flag applications in ${stage} for over ${days} days.`;
      if (!previous) {
        await tx.agentDefinition.create({ data: {
          id, name: spec.name, builtin: true, authorId: "system", status: "PUBLISHED",
          versions: { create: { number: 1, spec, request, reviewerId: "system", publishedAt: new Date(), assumptions: [request] } },
        } });
        continue;
      }
      if (!Array.isArray(latest?.assumptions) || latest.assumptions[0] !== request) {
        await tx.agentVersion.create({ data: {
          agentId: id, number: (latest?.number ?? 0) + 1, spec, request,
          reviewerId: "system", publishedAt: new Date(), assumptions: [request],
        } });
      }
      if (previous.status === "RETIRED") await tx.agentDefinition.update({ where: { id }, data: { status: "PUBLISHED" } });
    }
  }, { isolationLevel: "Serializable" });
}
