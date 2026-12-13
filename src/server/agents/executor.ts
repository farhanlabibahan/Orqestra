import type { Prisma } from "@prisma/client";
import { DateTime } from "luxon";
import { db } from "@/server/db";
import { getHolidaySet, getPolicy } from "@/server/hr/policy";
import { checkSpec } from "./catalog";
import { countMatchingSubjects, buildWhere, matchingSubjects } from "./query";
import { loadRecipientContext, proposalSelect, renderProposal } from "./proposals";

function parseStoredSpec(input: Prisma.JsonValue) {
  const { spec, errors } = checkSpec(input);
  if (!spec) throw new Error(errors.join(" "));
  return spec;
}

export class AgentNotPublished extends Error {
  constructor() {
    super("Only the current published agent version can run.");
  }
}

export class ScheduledAgentAlreadyRan extends Error {}

/** A persisted version anchors the run to the exact spec the reviewer sees. */
export async function dryRunAgentVersion(versionId: string, now = new Date()) {
  const [policy, holidays] = await Promise.all([getPolicy(), getHolidaySet()]);
  const startedAt = now;
  const started = Date.now();
  return db.$transaction(async (tx) => {
    const version = await tx.agentVersion.findUniqueOrThrow({
      where: { id: versionId },
      select: { agentId: true, spec: true },
    });
    const spec = parseStoredSpec(version.spec);
    const where = buildWhere(spec, policy, holidays, now);
    const [matched, rows, recipients] = await Promise.all([
      countMatchingSubjects(tx, spec.source, where),
      matchingSubjects(tx, spec.source, where, proposalSelect(spec), Math.min(10, spec.limits.maxPerRun)),
      loadRecipientContext(tx),
    ]);
    const sample = rows.map((row) => renderProposal(spec, row, recipients));
    const run = await tx.agentRun.create({
      data: {
        agentId: version.agentId,
        versionId,
        trigger: "dry_run",
        dryRun: true,
        status: "SUCCEEDED",
        matched,
        overflow: Math.max(0, matched - spec.limits.maxPerRun),
        summary: JSON.stringify(sample),
        startedAt,
        finishedAt: new Date(),
        durationMs: Date.now() - started,
      },
    });
    return { run, sample };
  });
}

/** Only the latest published version may run, including when a draft is in review. */
export async function runAgentVersion(
  versionId: string,
  options: { trigger: "manual" | "schedule"; now?: Date; deadline?: number },
) {
  const now = options.now ?? new Date();
  const started = Date.now();
  const version = await db.agentVersion.findUniqueOrThrow({ where: { id: versionId }, select: { agentId: true } });
  const { agentId } = version;

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const [policy, holidays] = await Promise.all([getPolicy(), getHolidaySet()]);
      const localNow = DateTime.fromJSDate(now, { zone: policy.timezone });
      const localDate = localNow.toISODate();
      if (!localDate) throw new Error("The agent requires a valid organisation time zone and run time.");
      const today = {
        gte: localNow.startOf("day").toJSDate(),
        lt: localNow.plus({ days: 1 }).startOf("day").toJSDate(),
      };
      const remaining = options.deadline === undefined ? 5_000 : options.deadline - Date.now();
      if (remaining <= 0) throw new Error("The scheduler time budget was reached.");
      const maxWait = Math.min(2_000, Math.max(1, Math.floor(remaining / 4)));
      const timeout = Math.max(1, Math.min(5_000, remaining - maxWait));

      return await db.$transaction(async (tx) => {
        const active = await tx.agentVersion.findFirst({
          where: { agentId, agent: { status: "PUBLISHED" }, publishedAt: { not: null } },
          orderBy: { number: "desc" },
          select: { id: true, spec: true },
        });
        if (active?.id !== versionId) throw new AgentNotPublished();
        if (options.trigger === "schedule" && await tx.agentRun.findFirst({
          where: { versionId, dryRun: false, status: "SUCCEEDED", startedAt: today },
          select: { id: true },
        })) {
          throw new ScheduledAgentAlreadyRan();
        }

        const spec = parseStoredSpec(active.spec);
        const where = buildWhere(spec, policy, holidays, now);
        const [matched, already, recipients] = await Promise.all([
          countMatchingSubjects(tx, spec.source, where),
          tx.agentProposal.count({ where: { agentId, createdAt: today } }),
          loadRecipientContext(tx),
        ]);
        const room = Math.min(spec.limits.maxPerRun, Math.max(0, spec.limits.maxRemindersPerDay - already));
        const rows = room ? await matchingSubjects(tx, spec.source, where, proposalSelect(spec), spec.limits.maxPerRun) : [];
        const previous = rows.length ? await tx.agentProposal.findMany({
          where: { versionId, createdAt: today, subjectId: { in: rows.map(({ id }) => id) } },
          select: { subjectId: true },
        }) : [];
        const alreadyProposed = new Set(previous.map(({ subjectId }) => subjectId));
        const items = rows.filter(({ id }) => !alreadyProposed.has(id)).flatMap((row) => {
          const { recipientUserIds, ...item } = renderProposal(spec, row, recipients);
          const key = `${versionId}:${item.subjectId}:${localDate}`;
          return recipientUserIds.map((recipientUserId, index) => ({
            ...item,
            recipientUserId,
            dedupeKey: index === 0 ? key : `${key}:${recipientUserId}`,
          }));
        });
        const overflow = Math.max(0, matched - rows.length) + Math.max(0, items.length - room);
        const run = await tx.agentRun.create({
          data: {
            agentId, versionId, trigger: options.trigger, status: "SUCCEEDED", matched, overflow,
            attempts: attempt, startedAt: now,
          },
        });
        const chosen = items.slice(0, room);
        const created = chosen.length ? (await tx.agentProposal.createMany({
          data: chosen.map((item) => ({ ...item, agentId, versionId, runId: run.id, createdAt: now })),
          skipDuplicates: true,
        })).count : 0;
        return tx.agentRun.update({
          where: { id: run.id },
          data: { created, finishedAt: new Date(), durationMs: Date.now() - started },
        });
      }, { isolationLevel: "Serializable", maxWait, timeout });
    } catch (error) {
      if (error instanceof AgentNotPublished || error instanceof ScheduledAgentAlreadyRan) throw error;
      if (attempt === 2) {
        return db.agentRun.create({
          data: {
            agentId, versionId, trigger: options.trigger, status: "FAILED",
            error: "The agent could not complete its run. Try again or review the saved rule.",
            attempts: attempt, startedAt: now, finishedAt: new Date(), durationMs: Date.now() - started,
          },
        });
      }
    }
  }
  throw new Error("Unreachable agent retry state.");
}
