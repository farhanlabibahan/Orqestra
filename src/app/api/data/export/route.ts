import { connection } from "next/server";
import { Forbidden } from "@/server/guard";
import { exportApplicationData, exportCandidateData } from "@/server/rights";
import { exportThrottle, ipKey, requestIp, tooManyResponse } from "@/server/throttle";

// Plain JSON download of everything held about a candidate (FR-M17-01). Owner/Admin only.
// GET /api/data/export?applicationId=...  or  ?candidateId=...  Owner: Person A.

export async function GET(request: Request) {
  await connection();
  const rate = exportThrottle.hit(ipKey(requestIp(request.headers) ?? "local"));
  if (!rate.allowed) return tooManyResponse(rate.retryAfterMs);
  const url = new URL(request.url);
  const applicationId = url.searchParams.get("applicationId");
  const candidateId = url.searchParams.get("candidateId");
  if (!applicationId && !candidateId) {
    return Response.json({ error: "applicationId or candidateId is required" }, { status: 400 });
  }
  try {
    const bundle = applicationId ? await exportApplicationData(applicationId) : await exportCandidateData(candidateId!);
    const name = `orqestra-data-${applicationId ?? candidateId}.json`.replace(/[^A-Za-z0-9._-]/g, "_");
    return new Response(JSON.stringify(bundle, null, 2), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="${name}"`,
        "cache-control": "no-store",
      },
    });
  } catch (e) {
    if (e instanceof Forbidden) return Response.json({ error: "forbidden" }, { status: 403 });
    if (e instanceof Error && /not found/i.test(e.message)) return Response.json({ error: e.message }, { status: 404 });
    throw e;
  }
}
