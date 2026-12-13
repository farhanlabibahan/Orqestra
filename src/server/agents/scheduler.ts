import { DateTime } from "luxon";
import { isWeekend, type Policy } from "@/lib/hr-policy";
import { AgentSpecSchema, type AgentSpec } from "@/lib/agent-spec";
import { db } from "@/server/db";
import { getPolicy } from "@/server/hr/policy";
import { AgentNotPublished, runAgentVersion, ScheduledAgentAlreadyRan } from "./executor";
import { recordAgentRunEvents } from "./run-events";

const MAX_RUNS = 20;
const TICK_BUDGET_MS = 50_000;

export function scheduleIsDue(trigger: AgentSpec["trigger"], localNow: DateTime, policy: Policy) {
  const date = localNow.toISODate();
  if (trigger.kind !== "schedule" || !date || localNow.toFormat("HH:mm") < trigger.at) return false;
  if (trigger.frequency === "weekdays") return !isWeekend(date, policy);
  if (trigger.frequency === "weekly") return localNow.weekday % 7 === trigger.weekday;
  return true;
}

export async function runScheduledBatch(
  versionIds: readonly string[],
  run: (versionId: string, budgetMs: number) => Promise<void>,
  deadline: number,
  clock = () => Date.now(),
) {
  let ran = 0;
  for (const versionId of versionIds.slice(0, MAX_RUNS)) {
    const budgetMs = deadline - clock();
    if (budgetMs <= 0) break;
    try {
      await run(versionId, budgetMs);
      ran++;
    } catch (error) {
      if (!(error instanceof AgentNotPublished || error instanceof ScheduledAgentAlreadyRan)) {
        console.error("Scheduled agent could not start.", versionId);
      }
    }
  }
  return { ran };
}

export async function runDueAgents(now = new Date()): Promise<{ ran: number }> {
  const deadline = Date.now() + TICK_BUDGET_MS;
  const policy = await getPolicy();
  const localNow = DateTime.fromJSDate(now, { zone: policy.timezone });
  const today = localNow.startOf("day").toJSDate();
  const agents = await db.agentDefinition.findMany({
    where: { status: "PUBLISHED" },
    orderBy: { id: "asc" },
    select: {
      versions: {
        where: { publishedAt: { not: null } },
        orderBy: { number: "desc" },
        take: 1,
        select: {
          id: true, spec: true,
          runs: {
            where: { dryRun: false, startedAt: { gte: today } },
            orderBy: { startedAt: "desc" },
            select: { status: true, startedAt: true },
          },
        },
      },
    },
  });
  const candidates = agents.flatMap(({ versions: [version] }) => {
    if (!version || version.runs.some(({ status }) => status === "SUCCEEDED")) return [];
    const parsed = AgentSpecSchema.safeParse(version.spec);
    if (!parsed.success || !scheduleIsDue(parsed.data.trigger, localNow, policy)) return [];
    return [{ id: version.id, lastAttempt: version.runs[0]?.startedAt.getTime() ?? 0 }];
  });
  candidates.sort((a, b) => a.lastAttempt - b.lastAttempt);
  return runScheduledBatch(candidates.map(({ id }) => id), async (versionId) => {
    const run = await runAgentVersion(versionId, { now, trigger: "schedule", deadline });
    await recordAgentRunEvents(null, run);
  }, deadline);
}
