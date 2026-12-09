import { timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import { getEnv } from "@/env";
import { runRetention } from "@/server/rights";

// Daily retention and anonymisation (FR-M17-03, Plan 5.4). Same bearer CRON_SECRET pattern as /api/cron/agents.
// Also accepts the x-cron-secret header with the same secret. Owner: Person A.

function secretMatches(request: Request, secret: string): boolean {
  const supplied = request.headers.get("authorization") ?? `Bearer ${request.headers.get("x-cron-secret") ?? ""}`;
  const a = Buffer.from(supplied);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function handle(request: Request) {
  await connection();
  if (!secretMatches(request, getEnv().CRON_SECRET)) {
    return Response.json({ error: "unauthorised" }, { status: 401 });
  }
  return Response.json(await runRetention({ system: true }));
}

export const GET = handle;
export const POST = handle;
