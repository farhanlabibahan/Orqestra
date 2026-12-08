import { connection } from "next/server";
import { getEnv } from "@/env";
import { runDueAgents, sendWeeklyBriefing } from "@/server/agents";
import { runRetention } from "@/server/rights";

// Scheduled work (Plan 5.4). Call every 5 minutes. Accepts only the bearer
// CRON_SECRET. Owner: Person A (route); B owns the two agent functions.

export async function GET(request: Request) {
  await connection();
  const expected = `Bearer ${getEnv().CRON_SECRET}`;
  if (request.headers.get("authorization") !== expected) {
    return Response.json({ error: "unauthorised" }, { status: 401 });
  }
  const agents = await runDueAgents();
  const briefing = await sendWeeklyBriefing();
  const retention = await runRetention();
  return Response.json({ agents, briefing, retention });
}
