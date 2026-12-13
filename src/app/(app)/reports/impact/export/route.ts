import { connection } from "next/server";
import { Forbidden } from "@/server/guard";
import { impactCsv, ImpactError, impactReport } from "@/server/agents/impact";

export async function GET(request: Request) {
  await connection();
  const query = new URL(request.url).searchParams;
  try {
    const report = await impactReport({
      from: query.get("from") ?? undefined,
      to: query.get("to") ?? undefined,
      adminHours: query.get("adminHours") ?? undefined,
    });
    return new Response(impactCsv(report), { headers: {
      "Cache-Control": "no-store",
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="orqestra-impact-${report.from}-${report.to}.csv"`,
    } });
  } catch (error) {
    if (error instanceof Forbidden) return Response.json({ error: "No access" }, { status: 403 });
    if (error instanceof ImpactError) return Response.json({ error: error.message }, { status: 400 });
    throw error;
  }
}
