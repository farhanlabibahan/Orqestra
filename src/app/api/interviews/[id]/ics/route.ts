import { db } from "@/server/db";
import { Forbidden, requireRole } from "@/server/guard";
import { icsFor } from "@/server/hiring/interviews";
import { getOrganisation } from "@/server/org/setup";

// Calendar file for one interview (M14, FR-M14-03). Each interviewer gets the event with themselves as attendee.
// Hiring team and the interview's own interviewers only.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole("EMPLOYEE", "ADMIN", "SUPER_ADMIN");
    const { id } = await params;
    const iv = await db.interview.findUnique({
      where: { id },
      select: {
        id: true, scheduledAt: true, mode: true, interviewerIds: true,
        application: { select: { id: true, candidate: { select: { name: true } }, job: { select: { title: true } } } },
      },
    });
    const team = user.role === "ADMIN" || user.role === "SUPER_ADMIN";
    if (!iv || (!team && !iv.interviewerIds.includes(user.id))) return new Response("Not found", { status: 404 });
    const [me, org] = await Promise.all([db.user.findUnique({ where: { id: user.id }, select: { name: true, email: true } }), getOrganisation()]);
    const base = process.env.APP_URL?.replace(/\/$/, "");
    const body = icsFor({
      id: iv.id,
      scheduledAt: iv.scheduledAt,
      mode: iv.mode,
      candidateName: iv.application.candidate.name,
      jobTitle: iv.application.job.title,
      organiser: org?.name ?? "Orqestra",
      attendee: me ?? undefined,
      appUrl: base ? `${base}${team ? `/hiring/applications/${iv.application.id}` : `/portal/interviews/${iv.id}`}` : undefined,
    });
    return new Response(body, {
      headers: {
        "content-type": "text/calendar; charset=utf-8",
        "content-disposition": `attachment; filename="interview-${iv.id}.ics"`,
        "cache-control": "private, no-store",
      },
    });
  } catch (e) {
    if (e instanceof Forbidden) return new Response("Not found", { status: 404 });
    console.error("interview ics failed", e);
    return new Response("Something went wrong", { status: 500 });
  }
}
