import { connection } from "next/server";
import { getEnv } from "@/env";
import { runRetention } from "@/server/rights";

// Daily retention and anonymisation (Plan 5.4, M17). Owner: Person A.

export async function GET(request: Request) {
  await connection();
  if (request.headers.get("authorization") !== `Bearer ${getEnv().CRON_SECRET}`) {
    return Response.json({ error: "unauthorised" }, { status: 401 });
  }
  return Response.json(await runRetention());
}
