import { connection } from "next/server";

// Liveness probe (Plan 10.8). Phase 0: process only. Phase 1 adds the database
// and AI provider status. connection() keeps the response per-request, not cached.
export async function GET() {
  await connection();
  return Response.json({ status: "ok" });
}
