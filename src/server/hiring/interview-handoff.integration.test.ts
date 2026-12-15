import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { PrismaClient } from "@prisma/client";

const mocks = vi.hoisted(() => ({ send: vi.fn(), role: vi.fn() }));
vi.mock("@/server/mail", () => ({ sendMail: mocks.send }));
vi.mock("@/server/guard", () => ({ requireRole: mocks.role }));
vi.mock("@/server/platform/logbook", () => ({ recordLogbookEvent: vi.fn() }));
const url = process.env.AUD005_TEST_DATABASE_URL;
const safe = url && ["127.0.0.1", "localhost"].includes(new URL(url).hostname) && new URL(url).pathname === "/aud005";

describe.skipIf(!safe)("AUD-005 interview handoff on disposable PostgreSQL", () => {
  let db: PrismaClient;
  let root: string;
  let jobId: string, appId: string, actorId: string, interviewerId: string;
  const details = "Test meeting room: synthetic fixture";
  beforeAll(async () => {
    root = mkdtempSync(path.join(tmpdir(), "aud005-storage-"));
    vi.stubEnv("STORAGE_DIR", root);
    vi.stubEnv("DATABASE_URL", url!);
    vi.stubEnv("APP_URL", "http://localhost:3199");
    db = (await import("@/server/db")).dbForWorkspace("real");
    const actor = await db.user.create({ data: { name: "Test admin", email: `${crypto.randomUUID()}@test.invalid`, role: "ADMIN" } });
    const interviewer = await db.user.create({ data: { name: "Test interviewer", email: `${crypto.randomUUID()}@test.invalid` } });
    actorId = actor.id; interviewerId = interviewer.id;
    mocks.role.mockResolvedValue(actor);
    const job = await db.job.create({ data: { title: "Test job", description: "Test", criteria: [{ id: "c1", label: "Skill" }] } });
    const candidate = await db.candidate.create({ data: { name: "Test candidate", email: `${crypto.randomUUID()}@test.invalid` } });
    const app = await db.application.create({ data: { jobId: job.id, candidateId: candidate.id, stage: "SCREEN" } });
    jobId = job.id; appId = app.id;
  });
  afterAll(async () => { await db?.$disconnect(); if (root) rmSync(root, { recursive: true, force: true }); vi.unstubAllEnvs(); });

  it("rolls back the booking and stage if the audit event cannot be written", async () => {
    const { prismaInterviewStore } = await import("./interviews");
    await expect(prismaInterviewStore.create({ applicationId: appId, scheduledAt: new Date(Date.now() + 86400000), interviewerIds: [interviewerId], mode: "video" }, "nonexistent-actor")).rejects.toThrow();
    expect((await db.application.findUniqueOrThrow({ where: { id: appId } })).stage).toBe("SCREEN");
    expect(await db.interview.count({ where: { applicationId: appId } })).toBe(0);
  });

  it("serializes a repeated request, moves the stage once, exposes only scoped appointment data and handles mail retry", async () => {
    const { scheduleInterviewWith, prismaInterviewStore } = await import("./interviews");
    const { sendInterviewEmail } = await import("./mail");
    const { createPortalLink, getPortalView } = await import("./portal");
    const requestId = crypto.randomUUID();
    const scheduledAt = new Date(Date.now() + 10 * 86400000);
    const when = new Date(scheduledAt.getTime() + 6 * 3600000).toISOString().slice(0, 16);
    const input = { applicationId: appId, when, interviewerIds: [interviewerId], mode: "video" as const, meetingDetails: details, requestId };
    const deps = { store: prismaInterviewStore, emit: async () => null };
    const results = await Promise.all([scheduleInterviewWith(deps, { id: actorId }, input), scheduleInterviewWith(deps, { id: actorId }, input)]);
    expect(results.every((r) => r.ok)).toBe(true);
    const interview = await db.interview.findFirstOrThrow({ where: { applicationId: appId } });
    expect(await db.interview.count({ where: { applicationId: appId } })).toBe(1);
    expect((await db.application.findUniqueOrThrow({ where: { id: appId } })).stage).toBe("INTERVIEW");
    expect(await db.event.count({ where: { subjectId: appId, verb: "application.stage_changed" } })).toBe(1);
    expect(await db.event.count({ where: { subjectId: appId, verb: "interview.scheduled" } })).toBe(1);
    expect(JSON.stringify(await db.event.findMany({ where: { subjectId: appId } }))).not.toContain(details);
    mocks.send.mockResolvedValueOnce({ sent: false, reason: "unavailable" }).mockResolvedValueOnce({ sent: true });
    expect((await sendInterviewEmail(interview.id)).sent).toBe(false);
    expect((await db.interview.findUniqueOrThrow({ where: { id: interview.id } })).mailStatus).toBe("FAILED");
    expect((await sendInterviewEmail(interview.id)).sent).toBe(true);
    expect(mocks.send.mock.calls[1][2]).toContain(details);
    expect((await db.interview.findUniqueOrThrow({ where: { id: interview.id } })).mailStatus).toBe("SENT");
    await db.interview.update({ where: { id: interview.id }, data: { mailStatus: "SENDING", mailAttemptAt: new Date() } });
    expect((await sendInterviewEmail(interview.id)).sent).toBe(false);
    await db.interview.update({ where: { id: interview.id }, data: { mailAttemptAt: new Date(Date.now() - 6 * 60_000) } });
    mocks.send.mockResolvedValueOnce({ sent: true });
    expect((await sendInterviewEmail(interview.id)).sent).toBe(true);
    const link = await createPortalLink(appId);
    const view = await getPortalView(link.split("/").pop()!);
    expect(view.ok && view.view.appointments[0]).toMatchObject({ meetingDetails: details, mode: "video" });
    expect(JSON.stringify(view)).not.toContain("interviewerId");
    const otherCandidate = await db.candidate.create({ data: { name: "Other", email: `${crypto.randomUUID()}@test.invalid` } });
    const other = await db.application.create({ data: { jobId, candidateId: otherCandidate.id, stage: "INTERVIEW" } });
    const otherLink = await createPortalLink(other.id);
    expect(JSON.stringify(await getPortalView(otherLink.split("/").pop()!))).not.toContain(details);
  });

  it("emails the HIRED stage on offer acceptance and exposes delivery failure", async () => {
    const { markAccepted } = await import("./offers");
    await db.application.update({ where: { id: appId }, data: { stage: "OFFER" } });
    const offer = await db.offer.create({ data: { applicationId: appId, state: "SENT", createdById: actorId } });
    mocks.send.mockReset().mockResolvedValue({ sent: false, reason: "unavailable" });
    const result = await markAccepted(offer.id);
    expect(result.ok && result.warning).toMatch(/candidate email was not sent/);
    expect((await db.application.findUniqueOrThrow({ where: { id: appId } })).stage).toBe("HIRED");
    expect(mocks.send).toHaveBeenCalledOnce();
    expect((await markAccepted(offer.id)).ok).toBe(false);
    expect(mocks.send).toHaveBeenCalledOnce();
  });
});
