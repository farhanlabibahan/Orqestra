// Agent runtime entry points that the cron route calls (Plan 8.8, 8.14, 5.4).
import { runDueAgents as runScheduler } from "./scheduler";
import { deliverDueWebhooks } from "./webhooks";
import { synchronizeStageAgeAgents } from "./bottlenecks";

export async function runDueAgents(): Promise<{ ran: number }> {
  const [result] = await Promise.all([
    synchronizeStageAgeAgents().catch(() => console.error("Stage-age rules could not be updated.")).then(() => runScheduler()),
    deliverDueWebhooks().catch(() => console.error("The webhook queue could not be processed.")),
  ]);
  return result;
}
export { sendWeeklyBriefing } from "./briefing";
