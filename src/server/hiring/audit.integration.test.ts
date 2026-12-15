import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { EVENT_VERBS } from "@/server/events";
import { deliverDueWebhooks } from "@/server/agents/webhooks";
import { prismaInterviewStore } from "./interviews";
import { prismaScoreStore } from "./scorecards";
import { createOfferWith, decideApprovalWith, markWith, prismaOfferStore, submitOfferWith, updateOfferWith } from "./offers";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("atomic hiring audit events", () => {
  const suffix = crypto.randomUUID();
  const owner = { id: `owner-${suffix}`, role: "SUPER_ADMIN" as const };
  const approverA = { id: `approve-a-${suffix}`, role: "ADMIN" as const };
  const approverB = { id: `approve-b-${suffix}`, role: "ADMIN" as const };
  const missing = `missing-${suffix}`;
  let jobId = "", candidateId = "", appId = "", offerId = "", endpointId = "";
  const noop = async () => null;

  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    process.env.DEMO_ENABLED = "0";
    await db.user.createMany({ data: [owner, approverA, approverB].map((user) => ({ ...user, name: "Audit fixture", email: `${user.id}@test.invalid` })) });
    const job = await db.job.create({ data: { title: "Audit fixture", description: "test", criteria: [{ id: "c1", label: "Skill", must: true }] } });
    jobId = job.id;
    const candidate = await db.candidate.create({ data: { name: "Private candidate", email: `${suffix}@test.invalid` } });
    candidateId = candidate.id;
    const app = await db.application.create({ data: { jobId, candidateId, stage: "OFFER" } });
    appId = app.id;
    const endpoint = await db.webhookEndpoint.create({ data: { url: "https://example.com/audit-test", secret: "test-secret", verbs: ["interview.scheduled", "scorecard.added", "offer.created", "offer.accepted"], createdAt: new Date(Date.now() - 1000) } });
    endpointId = endpoint.id;
  });

  afterAll(async () => {
    if (endpointId) { await db.webhookDelivery.deleteMany({ where: { endpointId } }); await db.webhookEndpoint.delete({ where: { id: endpointId } }); }
    if (appId) {
      await db.event.deleteMany({ where: { OR: [{ subjectId: appId }, ...(offerId ? [{ subjectId: offerId }] : [])] } });
      await db.scorecard.deleteMany({ where: { applicationId: appId } });
      await db.interview.deleteMany({ where: { applicationId: appId } });
      if (offerId) { await db.offerApproval.deleteMany({ where: { offerId } }); await db.offer.delete({ where: { id: offerId } }); }
      await db.application.delete({ where: { id: appId } });
    }
    if (candidateId) await db.candidate.delete({ where: { id: candidateId } });
    if (jobId) await db.job.delete({ where: { id: jobId } });
    await db.user.deleteMany({ where: { id: { in: [owner.id, approverA.id, approverB.id] } } });
    await db.$disconnect();
  });

  it("commits interview and scorecard events with writes and rolls back on audit failure", async () => {
    for (const verb of ["interview.scheduled", "scorecard.added", "offer.created", "offer.updated", "offer.submitted", "offer.approval.decided", "offer.sent", "offer.accepted", "offer.declined"]) {
      expect(EVENT_VERBS).toContain(verb);
    }
    const input = { applicationId: appId, scheduledAt: new Date(Date.now() + 86400000), interviewerIds: [owner.id, approverA.id], mode: "video" };
    await expect(prismaInterviewStore.create(input, missing)).rejects.toThrow();
    expect(await db.interview.count({ where: { applicationId: appId } })).toBe(0);
    await prismaInterviewStore.create(input, owner.id);
    const score = { applicationId: appId, interviewerId: owner.id, ratings: { c1: 3 }, recommendation: 3, notes: "private scorecard note" };
    await expect(prismaScoreStore.create({ ...score, interviewerId: missing }, { id: missing, role: "ADMIN" })).rejects.toThrow();
    expect(await db.scorecard.count({ where: { applicationId: appId } })).toBe(0);
    const row = await prismaScoreStore.create(score, owner);
    expect(row).not.toBeNull();
    expect(await prismaScoreStore.create(score, owner)).toBeNull();
    const events = await db.event.findMany({ where: { subjectId: appId }, orderBy: { at: "asc" } });
    expect(events.map((event) => event.verb)).toEqual(["interview.scheduled", "scorecard.added"]);
    expect(events.every((event) => event.actorId === owner.id)).toBe(true);
    expect(JSON.stringify(events)).not.toContain("private scorecard note");
  });

  it("records offer transitions once and rolls back when the event cannot be persisted", async () => {
    const store = { ...prismaOfferStore, eligibleApprovers: async () => [approverA, approverB] };
    const deps = { store, emit: noop };
    await expect(createOfferWith(deps, { id: missing, role: "ADMIN" }, appId, { currency: "BDT", amount: "12345" })).rejects.toThrow();
    expect(await db.offer.count({ where: { applicationId: appId } })).toBe(0);
    const created = await createOfferWith(deps, owner, appId, { currency: "BDT", amount: "12345" });
    expect(created.ok).toBe(true);
    if (!created.ok) throw new Error("offer missing");
    offerId = created.id;
    await expect(updateOfferWith(deps, { id: missing, role: "ADMIN" }, offerId, { currency: "BDT", amount: "77777" })).rejects.toThrow();
    expect((await db.offer.findUniqueOrThrow({ where: { id: offerId } })).amount?.toString()).toBe("12345");
    expect((await updateOfferWith(deps, owner, offerId, { currency: "BDT", amount: "20000" })).ok).toBe(true);
    await expect(prismaOfferStore.transition(offerId, "DRAFT", "PENDING_APPROVAL", "submit", { approvers: [approverA.id], creator: owner.id }, missing)).rejects.toThrow();
    expect((await db.offer.findUniqueOrThrow({ where: { id: offerId } })).state).toBe("DRAFT");
    expect(await db.offerApproval.count({ where: { offerId } })).toBe(0);
    expect((await submitOfferWith(deps, owner, offerId)).ok).toBe(true);
    const invalidApproval = await db.offerApproval.create({ data: { offerId, approverId: missing } });
    await expect(prismaOfferStore.decide(offerId, invalidApproval.id, "APPROVED", null, missing)).rejects.toThrow();
    expect((await db.offerApproval.findUniqueOrThrow({ where: { id: invalidApproval.id } })).state).toBe("PENDING");
    await db.offerApproval.delete({ where: { id: invalidApproval.id } });
    const decisions = await Promise.all([decideApprovalWith(deps, approverA, offerId, "APPROVED"), decideApprovalWith(deps, approverB, offerId, "APPROVED")]);
    expect(decisions.every((decision) => decision.ok)).toBe(true);
    expect((await db.offer.findUniqueOrThrow({ where: { id: offerId } })).state).toBe("APPROVED");
    await expect(prismaOfferStore.transition(offerId, "APPROVED", "SENT", undefined, undefined, missing)).rejects.toThrow();
    expect((await db.offer.findUniqueOrThrow({ where: { id: offerId } })).state).toBe("APPROVED");
    expect((await markWith(deps, owner, offerId, "SENT")).ok).toBe(true);
    await expect(prismaOfferStore.transition(offerId, "SENT", "ACCEPTED", "accept", undefined, missing)).rejects.toThrow();
    expect((await db.offer.findUniqueOrThrow({ where: { id: offerId } })).state).toBe("SENT");
    expect((await db.application.findUniqueOrThrow({ where: { id: appId } })).stage).toBe("OFFER");
    expect((await markWith(deps, owner, offerId, "ACCEPTED")).ok).toBe(true);
    expect((await markWith(deps, owner, offerId, "ACCEPTED")).ok).toBe(false);
    const events = await db.event.findMany({ where: { subjectId: offerId } });
    expect(events.map((event) => event.verb).sort()).toEqual(["offer.created", "offer.updated", "offer.submitted", "offer.approval.decided", "offer.approval.decided", "offer.sent", "offer.accepted"].sort());
    expect(events.filter((event) => event.verb === "offer.approval.decided").map((event) => event.actorId).sort()).toEqual([approverA.id, approverB.id].sort());
    expect(JSON.stringify(events)).not.toMatch(/12345|20000|77777|private scorecard note|Private candidate/);
    expect(await db.event.count({ where: { subjectId: appId, verb: "application.stage_changed" } })).toBe(1);
  });

  it("delivers subscribed committed events without private metadata and without duplicates", async () => {
    const bodies: string[] = [];
    const send = async (_url: string, body: string) => { bodies.push(body); return 200; };
    const now = new Date(Date.now() + 1000);
    await deliverDueWebhooks(now, send);
    await deliverDueWebhooks(new Date(now.getTime() + 1000), send);
    const deliveries = await db.webhookDelivery.findMany({ where: { endpointId, deliveredAt: { not: null } } });
    expect(deliveries).toHaveLength(4);
    expect(bodies).toHaveLength(4);
    for (const body of bodies) {
      expect(JSON.parse(body)).not.toHaveProperty("meta");
      expect(body).not.toMatch(/12345|20000|private scorecard note|Private candidate/);
    }
  });

  it("records rejection and a later declined offer without exposing approval notes", async () => {
    const candidate = await db.candidate.create({ data: { name: "Second fixture", email: `second-${suffix}@test.invalid` } });
    const app = await db.application.create({ data: { jobId, candidateId: candidate.id, stage: "OFFER" } });
    let secondOffer = "";
    try {
      const deps = { store: { ...prismaOfferStore, eligibleApprovers: async () => [approverA] }, emit: noop };
      const created = await createOfferWith(deps, owner, app.id, { currency: "BDT", amount: "35000" });
      if (!created.ok) throw new Error("offer missing");
      secondOffer = created.id;
      expect((await submitOfferWith(deps, owner, secondOffer)).ok).toBe(true);
      expect((await decideApprovalWith(deps, approverA, secondOffer, "REJECTED", "private rejection note")).ok).toBe(true);
      expect((await submitOfferWith(deps, owner, secondOffer)).ok).toBe(true);
      expect((await decideApprovalWith(deps, approverA, secondOffer, "APPROVED")).ok).toBe(true);
      expect((await markWith(deps, owner, secondOffer, "SENT")).ok).toBe(true);
      expect((await markWith(deps, owner, secondOffer, "DECLINED")).ok).toBe(true);
      const events = await db.event.findMany({ where: { subjectId: secondOffer } });
      expect(events.filter((event) => event.verb === "offer.approval.decided")).toHaveLength(2);
      expect(events.filter((event) => event.verb === "offer.declined")).toHaveLength(1);
      expect(JSON.stringify(events)).not.toMatch(/private rejection note|35000|Second fixture/);
    } finally {
      if (secondOffer) {
        await db.event.deleteMany({ where: { subjectId: secondOffer } });
        await db.offerApproval.deleteMany({ where: { offerId: secondOffer } });
        await db.offer.delete({ where: { id: secondOffer } });
      }
      await db.application.delete({ where: { id: app.id } });
      await db.candidate.delete({ where: { id: candidate.id } });
    }
  });
});
