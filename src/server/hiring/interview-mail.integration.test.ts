import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { PrismaClient } from "@prisma/client";
vi.mock("@/server/platform/logbook", () => ({ recordLogbookEvent: vi.fn() }));
const database = process.env.AUD005_TEST_DATABASE_URL;
const smtp = process.env.AUD005_TEST_SMTP_URL;
const api = process.env.AUD005_TEST_MAIL_API;
const safe = database && smtp && api && new URL(database).hostname === "127.0.0.1" && new URL(database).pathname === "/aud005" && new URL(smtp).hostname === "127.0.0.1" && new URL(api).hostname === "127.0.0.1";

describe.skipIf(!safe)("AUD-005 synthetic SMTP delivery", () => {
  let db: PrismaClient, root: string;
  beforeAll(async () => {
    root = mkdtempSync(path.join(tmpdir(), "aud005-mail-"));
    vi.stubEnv("STORAGE_DIR", root);
    vi.stubEnv("DATABASE_URL", database!);
    vi.stubEnv("SMTP_URL", smtp!);
    vi.stubEnv("APP_URL", "http://localhost:3199");
    db = (await import("@/server/db")).dbForWorkspace("real");
  });
  afterAll(async () => { await db?.$disconnect(); if (root) rmSync(root, { recursive: true, force: true }); vi.unstubAllEnvs(); });
  it("sends a synthetic appointment through SMTP to the disposable mailbox", async () => {
    const marker = `AUD005-${crypto.randomUUID()}`;
    const job = await db.job.create({ data: { title: marker, description: "fixture", criteria: [] } });
    const candidate = await db.candidate.create({ data: { name: "Synthetic", email: `${crypto.randomUUID()}@test.invalid` } });
    const app = await db.application.create({ data: { jobId: job.id, candidateId: candidate.id, stage: "INTERVIEW" } });
    const iv = await db.interview.create({ data: { applicationId: app.id, scheduledAt: new Date(Date.now() + 86400000), interviewerIds: [], mode: "video", meetingDetails: "Synthetic meeting details", mailStatus: "PENDING" } });
    const { sendInterviewEmail } = await import("./mail");
    expect((await sendInterviewEmail(iv.id)).sent).toBe(true);
    const messages = await (await fetch(`${api}/api/v2/messages`)).text();
    expect(messages).toContain(marker);
    expect(messages).toContain("Synthetic meeting details");
    expect((await db.interview.findUniqueOrThrow({ where: { id: iv.id } })).mailStatus).toBe("SENT");
  });
});
