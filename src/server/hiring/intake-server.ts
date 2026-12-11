// Database wiring for the intake logic. Used by POST /api/applications and tests with a real database.
import { db } from "@/server/db";
import { emit } from "@/server/events";
import { requireRole } from "@/server/guard";
import { createApplicationIn, upsertCandidateIn } from "./applications";
import { extractText } from "./extract";
import { removeResume, saveResume } from "./files";
import { createRateLimiter, processIntake, type IntakeDeps, type IntakeInput, type IntakeResult, type IntakeStore, type RateLimiter } from "./intake";

const g = globalThis as unknown as { __orqIntakeLimiter?: RateLimiter };
/** In-memory, per server process (NFR-05). A shared store is needed with more than one instance (docs/scale.md). */
export function sharedLimiter(): RateLimiter {
  return (g.__orqIntakeLimiter ??= createRateLimiter());
}

export function prismaIntakeStore(): IntakeStore {
  return {
    findJob: (id) => db.job.findUnique({ where: { id }, select: { id: true, status: true } }),
    transaction: (fn) =>
      db.$transaction((tx) =>
        fn({
          upsertCandidate: (i) => upsertCandidateIn(tx, i),
          findApplication: (jobId, candidateId) =>
            tx.application.findUnique({ where: { jobId_candidateId: { jobId, candidateId } }, select: { id: true } }),
          createApplication: (i) => createApplicationIn(tx, i),
          createConsent: (i) => tx.consentRecord.create({ data: i, select: { id: true } }),
          createDocument: (i) => tx.document.create({ data: i, select: { id: true } }),
        }),
      ),
    saveText: async (documentId, applicationId, text, chunks) => {
      await db.$transaction([
        db.documentChunk.deleteMany({ where: { documentId } }),
        db.document.update({ where: { id: documentId }, data: { text } }),
        db.documentChunk.createMany({ data: chunks.map((t, ord) => ({ documentId, applicationId, ord, text: t })) }),
      ]);
    },
  };
}

/** Recruiters, admins and owners only. */
export async function submitApplication(input: IntakeInput): Promise<IntakeResult> {
  const user = await requireRole("RECRUITER", "ADMIN", "OWNER");
  const deps: IntakeDeps = {
    store: prismaIntakeStore(),
    limiter: sharedLimiter(),
    saveFile: saveResume,
    removeFile: removeResume,
    extract: extractText,
    emit: (verb, type, id, meta) => emit(user.id, verb, type, id, meta),
  };
  const r = await processIntake(deps, input);
  if (r.ok && !r.duplicate) await (await import("./mail")).sendStageEmail(r.applicationId, "APPLIED");
  return r;
}
