// Demo job, criteria, 8 resumes and the stored NEEDS_VERIFICATION fixture (FR-M10-13).
// Owner: Person C. Safe to run twice: it does nothing when the demo job already exists.
// Relative imports on purpose: this runs under tsx, outside Next.
import { copyFile, mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { PrismaClient } from "@prisma/client";
import { db } from "../../src/server/db";
import { chunkText } from "../../src/server/chunks";
import { CONSENT_NOTICE_VERSION, CONSENT_PURPOSE } from "../../src/server/hiring/consent";
import { extractText } from "../../src/server/hiring/extract";
import { DEMO_JOB, RESUMES, type FixtureResume } from "../fixtures/resumes/data";

const resumeDir = path.join(process.cwd(), "prisma", "fixtures", "resumes");
const MIME = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
} as const;

// Spread of stages so the pipeline is not empty. Index matches RESUMES.
const STAGE_BY_INDEX = ["INTERVIEW", "SCREEN", "APPLIED", "REJECTED", "SCREEN", "APPLIED", "OFFER", "APPLIED"] as const;

async function resumeText(r: FixtureResume): Promise<string | null> {
  const file = path.join(resumeDir, `${r.slug}.${r.format}`);
  try {
    const text = await extractText(await readFile(file), r.format);
    if (text) return text;
  } catch {
    // Fall through to the source text when a fixture file has not been generated.
  }
  return r.lines.join("\n");
}

async function storeFixtureFile(r: FixtureResume): Promise<string> {
  const key = `hiring/seed/${r.slug}.${r.format}`;
  const root = process.env.STORAGE_DIR ?? path.join(process.cwd(), "storage");
  try {
    await mkdir(path.join(root, "hiring", "seed"), { recursive: true });
    await copyFile(path.join(resumeDir, `${r.slug}.${r.format}`), path.join(root, key));
  } catch {
    // Seeding still works without the file on disk; the document row keeps the key.
  }
  return key;
}

export async function seedHiring(client: PrismaClient = db): Promise<void> {
  const existing = await client.job.findFirst({ where: { title: DEMO_JOB.title }, select: { id: true } });
  if (existing) return;

  const job = await client.job.create({
    data: { ...DEMO_JOB, criteria: DEMO_JOB.criteria as never, status: "OPEN" },
    select: { id: true },
  });

  let evalApplicationId: string | null = null;
  let evalText: string | null = null;
  let evalDocId: string | null = null;

  for (const [i, r] of RESUMES.entries()) {
    const text = await resumeText(r);
    const storageKey = await storeFixtureFile(r);
    const candidate = await client.candidate.upsert({
      where: { email: r.email },
      create: { email: r.email, name: r.name, phone: r.phone },
      update: {},
      select: { id: true },
    });
    const app = await client.application.create({
      data: { jobId: job.id, candidateId: candidate.id, stage: STAGE_BY_INDEX[i], source: "seed" },
      select: { id: true },
    });
    await client.consentRecord.create({
      data: { applicationId: app.id, purpose: CONSENT_PURPOSE, noticeVersion: CONSENT_NOTICE_VERSION },
    });
    const doc = await client.document.create({
      data: { applicationId: app.id, kind: "resume", filename: `${r.slug}.${r.format}`, mime: MIME[r.format], storageKey, text },
      select: { id: true },
    });
    const chunks = text ? chunkText(text) : [];
    if (chunks.length) {
      await client.documentChunk.createMany({
        data: chunks.map((t, ord) => ({ documentId: doc.id, applicationId: app.id, ord, text: t })),
      });
    }
    if (i === 1) {
      evalApplicationId = app.id;
      evalText = text;
      evalDocId = doc.id;
    }
  }

  if (!evalApplicationId || !evalText || !evalDocId) return;
  await client.aiEvaluation.create({ data: evaluationFixture(evalApplicationId, evalDocId, evalText) });
}

/**
 * Stored fixture, not a model output (marked in `model` and `promptVersion`). Built for resume 2 (Tanvir Ahmed).
 * 4 of 6 criteria are sourced (SELF_REPORTED) with a quote copied exactly from the resume text;
 * one is NEEDS_VERIFICATION (the quote is not in the source, so it shows amber); one is MISSING.
 */
export function evaluationFixture(applicationId: string, documentId: string, resumeText: string) {
  const quote = (needle: string) => {
    if (!resumeText.includes(needle)) throw new Error(`fixture quote not in resume text: ${needle}`);
    return needle;
  };
  const src = { sourceType: "document", sourceId: documentId, verifiedById: null, verifiedAt: null };
  const none = { sourceType: null, sourceId: null, verifiedById: null, verifiedAt: null };
  const c = DEMO_JOB.criteria;
  const criteria = [
    { ...c[0], ...src, status: "SELF_REPORTED", quote: quote("Supervised 6 agents and ran daily briefings.") },
    { ...c[1], ...src, status: "SELF_REPORTED", quote: quote("Resolved escalated complaints directly with customers.") },
    { ...c[2], ...none, status: "MISSING", quote: "" },
    { ...c[3], ...src, status: "SELF_REPORTED", quote: quote("Used Freshdesk for all tickets.") },
    { ...c[4], ...src, status: "SELF_REPORTED", quote: quote("Prepared a weekly report on response time and resolution time for the manager.") },
    // Supported by the model, but this wording is not in the resume: needs a human check.
    { ...c[5], ...src, status: "NEEDS_VERIFICATION", quote: "Fluent in Bangla and English." },
  ];
  return {
    applicationId,
    model: "fixture:demo",
    promptVersion: "fixture-v1",
    summary: "Stored demo fixture. Six years in customer care with supervisor experience. Four of six criteria are sourced from the resume; one needs checking.",
    strengths: ["Supervised a team of 6 agents", "Resolves escalated complaints directly", "Reports weekly on response times"] as never,
    concerns: ["No help-centre writing shown", "Language level is not stated clearly"] as never,
    questions: ["Have you written help articles for customers?", "How would you describe your English level?"] as never,
    criteria: criteria as never,
  };
}
