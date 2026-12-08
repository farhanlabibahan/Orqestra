// Agent runtime entry points that the cron route calls (Plan 8.8, 8.14, 5.4).
// Owner: Person B. PHASE 0 STUBS with frozen signatures.

/** Runs every PUBLISHED scheduled agent that is due (max 20 agents, 50 s budget). */
export async function runDueAgents(): Promise<{ ran: number }> {
  return { ran: 0 };
}

/** Emails each Owner a weekly summary at 08:00 Sunday in the Owner's zone. */
export async function sendWeeklyBriefing(): Promise<{ sent: number }> {
  return { sent: 0 };
}
