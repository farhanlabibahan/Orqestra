import { db } from "@/server/db";
import { requireRole } from "@/server/guard";

const select = {
  id: true, scheduledAt: true, mode: true, meetingDetails: true,
  application: { select: { id: true, candidate: { select: { name: true } }, job: { select: { title: true, criteria: true } } } },
} as const;

export async function listAssignedInterviews() {
  const user = await requireRole();
  return db.interview.findMany({
    where: { interviewerIds: { has: user.id } },
    select: { id: true, scheduledAt: true, application: { select: { candidate: { select: { name: true } }, job: { select: { title: true } } } } },
    orderBy: [{ scheduledAt: "asc" }, { id: "asc" }],
  });
}

export async function getAssignedInterview(id: string) {
  const user = await requireRole();
  const interview = await db.interview.findFirst({ where: { id, interviewerIds: { has: user.id } }, select });
  if (!interview) return null;
  const own = await db.scorecard.findFirst({
    where: { applicationId: interview.application.id, interviewerId: user.id }, select: { id: true },
  });
  const raw = interview.application.job.criteria;
  const criteria = Array.isArray(raw) ? raw.flatMap((value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return [];
    const { id, label } = value as { id?: unknown; label?: unknown };
    return typeof id === "string" && typeof label === "string" ? [{ id, label }] : [];
  }) : [];
  return { interview, criteria, submitted: Boolean(own) };
}
