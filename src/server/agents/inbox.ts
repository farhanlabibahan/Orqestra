import { db } from "@/server/db";
import { agentText } from "@/lib/agent-text";
import { emit } from "@/server/events";
import { requireRole } from "@/server/guard";

export const DISMISSAL_REASONS = ["Not relevant", "Already handled", "Wrong person", "Too frequent", "Other"] as const;
type Reason = typeof DISMISSAL_REASONS[number];

export class InboxError extends Error {}

export async function listMyProposals() {
  const actor = await requireRole();
  const proposals = await db.agentProposal.findMany({
    where: { recipientUserId: actor.id },
    orderBy: [{ state: "asc" }, { createdAt: "desc" }, { id: "asc" }],
    include: { agent: { select: { name: true } }, version: { select: { number: true } } },
  });
  return { proposals, locale: actor.locale };
}

export async function decideProposal(id: string, decision: "ACCEPTED" | "DISMISSED", reason = "", rawNote = "") {
  const actor = await requireRole();
  const note = rawNote.trim();
  if (decision === "DISMISSED" && (!DISMISSAL_REASONS.includes(reason as Reason) || note.length > 500)) {
    throw new InboxError("Choose a dismissal reason and keep the note under 500 characters.");
  }
  const changed = await db.agentProposal.updateMany({
    where: { id, recipientUserId: actor.id, state: "OPEN" },
    data: {
      state: decision, decidedById: actor.id,
      decisionNote: decision === "DISMISSED" ? JSON.stringify({ reason, note }) : null,
    },
  });
  if (!changed.count) throw new InboxError("This proposal is unavailable or has already been decided.");
  await emit(actor.id, "agent.proposal.decided", "AgentProposal", id, { decision, ...(decision === "DISMISSED" ? { reason } : {}) });
}

export async function getMyProposalRecord(id: string) {
  const actor = await requireRole();
  const proposal = await db.agentProposal.findFirst({
    where: { id, recipientUserId: actor.id },
    include: { agent: { select: { name: true } }, version: { select: { number: true } } },
  });
  if (!proposal) return null;
  const tr = (text: string, values?: Record<string, string | number>) => agentText(actor.locale, text, values);
  const { subjectId } = proposal;
  const employeeName = { user: { select: { name: true } } } as const;
  let record: { name: string; context: string } | null = null;
  switch (proposal.subjectType) {
    case "attendance": {
      const row = await db.attendance.findUnique({ where: { id: subjectId }, select: { late: true, workDate: true, employee: { select: employeeName } } });
      if (row) record = { name: row.employee.user.name, context: `${tr("Attendance on {date}", { date: row.workDate.toISOString().slice(0, 10) })}${row.late ? ` · ${tr("Late arrival")}` : ""}` };
      break;
    }
    case "leave_request": {
      const row = await db.leaveRequest.findUnique({ where: { id: subjectId }, select: { state: true, days: true, employee: { select: employeeName } } });
      if (row) record = { name: row.employee.user.name, context: tr("Leave request · {days} day(s) · {status}", {
        days: row.days, status: actor.locale === "bn" ? tr(row.state) : row.state.toLowerCase(),
      }) };
      break;
    }
    case "exit_task": {
      const row = await db.exitTask.findUnique({ where: { id: subjectId }, select: {
        title: true, state: true, case: { select: { employee: { select: employeeName } } },
      } });
      if (row) record = { name: row.case.employee.user.name, context: `${row.title} · ${tr(row.state === "DONE" ? "Done" : "Open")}` };
      break;
    }
    case "application": {
      const row = await db.application.findUnique({ where: { id: subjectId }, select: { stage: true, job: { select: { title: true } } } });
      if (row) record = { name: row.job.title, context: tr("Application stage · {stage}", { stage: actor.locale === "bn" ? tr(row.stage) : row.stage.toLowerCase() }) };
      break;
    }
  }
  return { proposal, record, locale: actor.locale };
}
