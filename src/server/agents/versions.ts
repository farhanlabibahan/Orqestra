import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { rolesFor } from "@/lib/roles";
import { db } from "@/server/db";
import { emit } from "@/server/events";
import { requireRole } from "@/server/guard";
import { checkSpec } from "./catalog";
import { REQUEST_MAX, REQUEST_MIN } from "./compile";

const DraftSchema = z.strictObject({
  request: z.string().trim().min(REQUEST_MIN).max(REQUEST_MAX),
  spec: z.unknown(),
  assumptions: z.array(z.string().max(600)).max(6),
  unsupported: z.array(z.string().max(600)).max(6),
  promptVersion: z.string().min(1).max(100),
});

const VersionDetailsSchema = z.strictObject({
  authorId: z.string(),
  promptVersion: z.string(),
  assumptions: z.array(z.string()),
  unsupported: z.array(z.string()),
  reviewState: z.enum(["draft", "in_review", "rejected"]),
  reviewNote: z.string().optional(),
});

export class AgentVersionError extends Error {}

// The Phase 0 schema has a single JSON field for version metadata. Older
// versions store an assumptions array and use the definition's author.
export function readVersionDetails(value: Prisma.JsonValue, authorId: string): z.infer<typeof VersionDetailsSchema> {
  const parsed = VersionDetailsSchema.safeParse(value);
  if (parsed.success) return parsed.data;
  return {
    authorId,
    promptVersion: "unknown",
    assumptions: Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [],
    unsupported: [],
    reviewState: "draft",
  };
}

export async function createDraftVersion(input: z.input<typeof DraftSchema>, agentId?: string) {
  const actor = await requireRole(...rolesFor("agents.manage"));
  const parsed = DraftSchema.safeParse(input);
  if (!parsed.success) throw new AgentVersionError("Check the agent request and try again.");
  const draft = parsed.data;
  const departments = await db.department.findMany({ select: { id: true } });
  const { spec, errors } = checkSpec(draft.spec, { departmentIds: departments.map(({ id }) => id) });
  if (!spec) throw new AgentVersionError(errors.join(" "));
  const details: z.infer<typeof VersionDetailsSchema> = {
    authorId: actor.id,
    promptVersion: draft.promptVersion,
    assumptions: draft.assumptions,
    unsupported: draft.unsupported,
    reviewState: "draft",
  };
  const data = { spec, request: draft.request, assumptions: details };
  return db.$transaction(async (tx) => {
    if (!agentId) {
      const definition = await tx.agentDefinition.create({ data: { name: spec.name, authorId: actor.id } });
      return tx.agentVersion.create({ data: { ...data, agentId: definition.id, number: 1 } });
    }
    const definition = await tx.agentDefinition.findUnique({
      where: { id: agentId },
      select: { builtin: true, status: true, versions: { take: 1, orderBy: { number: "desc" }, select: { number: true } } },
    });
    if (!definition || definition.status === "RETIRED") throw new AgentVersionError("This agent is unavailable.");
    if (definition.builtin) throw new AgentVersionError("Copy this built-in agent to make changes.");
    return tx.agentVersion.create({ data: { ...data, agentId, number: (definition.versions[0]?.number ?? 0) + 1 } });
  }, { isolationLevel: "Serializable" });
}

export function recentDryRunWhere(versionId: string, now = new Date()): Prisma.AgentRunWhereInput {
  return {
    versionId,
    dryRun: true,
    status: "SUCCEEDED",
    finishedAt: { gte: new Date(now.getTime() - 24 * 60 * 60 * 1_000), lte: now },
  };
}

async function currentDraft(tx: Prisma.TransactionClient, versionId: string) {
  const version = await tx.agentVersion.findUnique({
    where: { id: versionId },
    include: { agent: { include: { versions: { take: 1, orderBy: { number: "desc" }, select: { id: true } } } } },
  });
  if (!version || version.agent.status === "RETIRED" || version.agent.builtin ||
      version.publishedAt || version.agent.versions[0]?.id !== versionId) {
    throw new AgentVersionError("This version is no longer available for review.");
  }
  return { version, details: readVersionDetails(version.assumptions, version.agent.authorId) };
}

async function requireRecentDryRun(tx: Prisma.TransactionClient, versionId: string, now?: Date) {
  const run = await tx.agentRun.findFirst({ where: recentDryRunWhere(versionId, now), select: { id: true } });
  if (!run) throw new AgentVersionError("Run a successful dry run in the last 24 hours first.");
}

export async function submitVersionForReview(versionId: string) {
  const actor = await requireRole(...rolesFor("agents.manage"));
  return db.$transaction(async (tx) => {
    const { details } = await currentDraft(tx, versionId);
    if (actor.id !== details.authorId || details.reviewState === "rejected") {
      throw new AgentVersionError("Only the author can submit this draft.");
    }
    await requireRecentDryRun(tx, versionId);
    return tx.agentVersion.update({
      where: { id: versionId },
      data: { assumptions: { ...details, reviewState: "in_review" } },
    });
  }, { isolationLevel: "Serializable" });
}

export async function publishVersion(versionId: string, now = new Date()) {
  const actor = await requireRole(...rolesFor("agents.manage"));
  const published = await db.$transaction(async (tx) => {
    const { version, details } = await currentDraft(tx, versionId);
    if (actor.id === details.authorId) throw new AgentVersionError("A different admin must approve.");
    if (details.reviewState !== "in_review") throw new AgentVersionError("This version is waiting for the author to submit it.");
    await requireRecentDryRun(tx, versionId, now);
    const { spec, errors } = checkSpec(version.spec);
    if (!spec) throw new AgentVersionError(errors.join(" "));
    await tx.agentDefinition.update({
      where: { id: version.agentId },
      data: { status: "PUBLISHED", name: spec.name },
    });
    return tx.agentVersion.update({ where: { id: versionId }, data: { reviewerId: actor.id, publishedAt: now } });
  }, { isolationLevel: "Serializable" });
  await emit(actor.id, "agent.published", "AgentVersion", versionId);
  return published;
}

export async function rejectVersion(versionId: string, note: string) {
  const actor = await requireRole(...rolesFor("agents.manage"));
  const reviewNote = note.trim();
  if (!reviewNote || reviewNote.length > 1_000) throw new AgentVersionError("Enter a review note of up to 1,000 characters.");
  return db.$transaction(async (tx) => {
    const { details } = await currentDraft(tx, versionId);
    if (actor.id === details.authorId) throw new AgentVersionError("A different admin must review this version.");
    if (details.reviewState !== "in_review") throw new AgentVersionError("This version is waiting for the author to submit it.");
    return tx.agentVersion.update({
      where: { id: versionId },
      data: { reviewerId: actor.id, assumptions: { ...details, reviewState: "rejected", reviewNote } },
    });
  }, { isolationLevel: "Serializable" });
}

export async function setAgentPaused(agentId: string, paused: boolean) {
  await requireRole(...rolesFor("agents.manage"));
  const status = paused ? "PAUSED" : "PUBLISHED";
  const changed = await db.agentDefinition.updateMany({
    where: {
      id: agentId,
      status: { in: ["PAUSED", "PUBLISHED"] },
      versions: { some: { publishedAt: { not: null } } },
    },
    data: { status },
  });
  if (!changed.count) throw new AgentVersionError("Only a published agent can be paused or resumed.");
  return status;
}

export async function copyBuiltinAgent(agentId: string) {
  await requireRole(...rolesFor("agents.manage"));
  const source = await db.agentVersion.findFirst({
    where: { agentId, agent: { builtin: true, status: { in: ["PUBLISHED", "PAUSED"] } }, publishedAt: { not: null } },
    orderBy: { number: "desc" },
  });
  if (!source) throw new AgentVersionError("The built-in agent is unavailable.");
  const { spec } = checkSpec(source.spec);
  if (!spec) throw new AgentVersionError("The built-in rule is invalid.");
  const details = readVersionDetails(source.assumptions, "system");
  return createDraftVersion({
    request: source.request, spec: { ...spec, name: `Copy of ${spec.name}`.slice(0, 60) },
    assumptions: details.assumptions, unsupported: details.unsupported, promptVersion: details.promptVersion,
  });
}
