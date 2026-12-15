import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const url = process.env.AUD011_TEST_DATABASE_URL;
if (url && !new URL(url).pathname.startsWith("/orqestra_aud011_")) throw new Error("AUD-011 requires a dedicated orqestra_aud011_ database");
vi.mock("server-only", () => ({}));
vi.mock("@/server/guard", () => ({
  Forbidden: class Forbidden extends Error {},
  requireRole: async () => { throw new Error("signed out"); },
}));

describe.skipIf(!url)("candidate data-rights journey (disposable database)", () => {
  let root: string;
  let client: import("@prisma/client").PrismaClient;
  let portal: typeof import("./hiring/portal");
  let rights: typeof import("./rights");
  beforeAll(async () => {
    root = await mkdtemp(path.join(tmpdir(), "orqestra-aud011-"));
    process.env.STORAGE_DIR = root;
    process.env.DATABASE_URL = url;
    process.env.DEMO_ENABLED = "0";
    client = (await import("./db")).createClient(url!);
    portal = await import("./hiring/portal");
    rights = await import("./rights");
  });
  afterAll(async () => {
    await client?.$disconnect();
    if (root) await rm(root, { recursive: true, force: true });
  });

  it("exports only the token's application, waits seven days and retries failed file deletion", async () => {
    const job = await client.job.create({ data: { title: "AUD011 role", description: "fixture", criteria: [], status: "OPEN" } });
    const a = await client.candidate.create({ data: { email: `a-${Date.now()}@example.invalid`, name: "Candidate A", phone: "123" } });
    const b = await client.candidate.create({ data: { email: `b-${Date.now()}@example.invalid`, name: "Candidate B" } });
    const app = await client.application.create({ data: { jobId: job.id, candidateId: a.id, stage: "SCREEN" } });
    const other = await client.application.create({ data: { jobId: job.id, candidateId: b.id, stage: "SCREEN" } });
    await client.consentRecord.create({ data: { applicationId: app.id, purpose: "recruitment", noticeVersion: "v1" } });
    await mkdir(path.join(root, "hiring"));
    await writeFile(path.join(root, "hiring", "a.pdf"), "private resume");
    const doc = await client.document.create({ data: { applicationId: app.id, kind: "resume", filename: "a.pdf", mime: "application/pdf", storageKey: "hiring/a.pdf", text: "private resume" } });
    await client.documentChunk.create({ data: { applicationId: app.id, documentId: doc.id, ord: 0, text: "private resume" } });
    await client.aiEvaluation.create({ data: { applicationId: app.id, model: "fixture", promptVersion: "v1", summary: "summary", strengths: [], concerns: [], questions: [], criteria: [] } });
    await client.scorecard.create({ data: { applicationId: app.id, interviewerId: "fixture", ratings: {}, recommendation: 3, notes: "[internal] hidden" } });
    const interview = await client.interview.create({ data: { applicationId: app.id, scheduledAt: new Date(Date.now() + 86400000), interviewerIds: [], meetingDetails: "Private appointment contact" } });
    await client.event.create({ data: { subjectType: "Application", subjectId: app.id, verb: "application.stage_changed", meta: { to: "SCREEN" } } });
    const token = (await portal.createPortalLink(app.id)).split("/portal/")[1];
    const exported = await portal.exportByToken(token);
    expect(exported.ok).toBe(true);
    if (!exported.ok) throw new Error("Export failed");
    const bundle = exported.data as { candidate: { name: string }; applications: { documents: unknown[]; evaluations: unknown[]; scorecards: unknown[] }[]; stageHistory: unknown[] };
    expect(bundle.candidate.name).toBe("Candidate A");
    expect(bundle.applications).toHaveLength(1);
    expect(bundle.applications[0].documents).toHaveLength(1);
    expect(bundle.applications[0].evaluations).toHaveLength(1);
    expect(bundle.applications[0].scorecards).toHaveLength(1);
    expect(bundle.stageHistory.length).toBeGreaterThan(0);
    expect(JSON.stringify(bundle)).not.toContain("Candidate B");
    expect(JSON.stringify(bundle)).not.toContain("[internal]");
    expect(JSON.stringify(bundle)).toContain("Private appointment contact");
    await expect(rights.exportApplicationData(other.id)).rejects.toThrow("signed out");
    expect((await portal.exportByToken("x".repeat(43))).ok).toBe(false);

    expect((await portal.withdrawByToken(token)).ok).toBe(true);
    await rights.runRetention({ system: true });
    expect((await client.candidate.findUniqueOrThrow({ where: { id: a.id } })).name).toBe("Candidate A");
    expect(await readFile(path.join(root, "hiring", "a.pdf"), "utf8")).toBe("private resume");
    const old = new Date(Date.now() - 8 * 86_400_000);
    await client.consentRecord.updateMany({ where: { applicationId: app.id }, data: { withdrawnAt: old } });
    await client.application.update({ where: { id: app.id }, data: { stageChangedAt: old } });
    await rights.runRetention({ system: true });
    expect((await client.candidate.findUniqueOrThrow({ where: { id: a.id } })).name).toBe("Anonymised candidate");
    expect((await client.candidate.findUniqueOrThrow({ where: { id: b.id } })).name).toBe("Candidate B");
    expect(await client.documentChunk.count({ where: { applicationId: app.id } })).toBe(0);
    expect((await client.interview.findUniqueOrThrow({ where: { id: interview.id } })).meetingDetails).toBeNull();
    await expect(readFile(path.join(root, "hiring", "a.pdf"))).rejects.toMatchObject({ code: "ENOENT" });
    expect((await rights.startAnonymisation({ candidateId: a.id }, { system: true })).alreadyAnonymised).toBe(true);

    const failCandidate = await client.candidate.create({ data: { email: `fail-${Date.now()}@example.invalid`, name: "Retry fixture" } });
    const failApp = await client.application.create({ data: { jobId: job.id, candidateId: failCandidate.id } });
    await mkdir(path.join(root, "hiring", "retry.pdf"));
    await client.document.create({ data: { applicationId: failApp.id, kind: "resume", filename: "retry.pdf", mime: "application/pdf", storageKey: "hiring/retry.pdf" } });
    await expect(rights.startAnonymisation({ candidateId: failCandidate.id }, { system: true })).rejects.toThrow("remains queued");
    expect(await client.pendingFileDeletion.count({ where: { candidateId: failCandidate.id } })).toBe(1);
    expect(await client.event.count({ where: { verb: "data.anonymised", subjectId: failCandidate.id } })).toBe(1);
    const dueCandidate = await client.candidate.create({ data: { email: `due-${Date.now()}@example.invalid`, name: "Due fixture" } });
    await client.application.create({ data: { jobId: job.id, candidateId: dueCandidate.id, stage: "REJECTED", stageChangedAt: new Date("2020-01-01T00:00:00Z") } });
    await expect(rights.runRetention({ system: true })).rejects.toThrow("remains queued");
    expect((await client.candidate.findUniqueOrThrow({ where: { id: dueCandidate.id } })).name).toBe("Anonymised candidate");
    await rm(path.join(root, "hiring", "retry.pdf"), { recursive: true });
    await writeFile(path.join(root, "hiring", "retry.pdf"), "retry content");
    await rights.runRetention({ system: true });
    expect(await client.pendingFileDeletion.count({ where: { candidateId: failCandidate.id } })).toBe(0);
    await expect(readFile(path.join(root, "hiring", "retry.pdf"))).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("rechecks withdrawal after waiting for the candidate lock", async () => {
    const job = await client.job.create({ data: { title: "Lock fixture", description: "fixture", criteria: [], status: "OPEN" } });
    const candidate = await client.candidate.create({ data: { name: "Concurrent withdrawal", email: `lock-${Date.now()}@example.invalid` } });
    const app = await client.application.create({ data: { jobId: job.id, candidateId: candidate.id, stage: "REJECTED", stageChangedAt: new Date("2020-01-01T00:00:00Z") } });
    await client.consentRecord.create({ data: { applicationId: app.id, purpose: "recruitment", noticeVersion: "v1" } });
    let retention!: Promise<unknown>;
    await client.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Candidate" WHERE id = ${candidate.id} FOR UPDATE`;
      retention = rights.runRetention({ system: true });
      let blocked = false;
      for (let attempt = 0; attempt < 100 && !blocked; attempt++) {
        const waits = await client.$queryRaw<{ count: bigint }[]>`SELECT count(*)::bigint AS count FROM pg_stat_activity WHERE wait_event_type = 'Lock' AND query LIKE '%Candidate%FOR UPDATE%'`;
        blocked = Number(waits[0].count) > 0;
        if (!blocked) await new Promise((resolve) => setTimeout(resolve, 50));
      }
      expect(blocked).toBe(true);
      await tx.consentRecord.updateMany({ where: { applicationId: app.id }, data: { withdrawnAt: new Date() } });
    }, { timeout: 10_000 });
    await retention;
    expect((await client.candidate.findUniqueOrThrow({ where: { id: candidate.id } })).name).toBe("Concurrent withdrawal");
  }, 20_000);
});
