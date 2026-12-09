// Data rights and retention (M17, FR-M17-01 to 04). Owner: Person A.
// Rules are in rights-core.ts and src/lib/retention.ts; this file connects them to Prisma and storage.
// Public functions need a signed-in Owner/Admin (data.manage) OR { system: true }, which only the cron route
// and the candidate portal pass. The *Internal functions have no guard and are used inside this file only.
import { unlink } from "node:fs/promises";
import path from "node:path";
import { rolesFor } from "@/lib/roles";
import { exitCasesDue, RETENTION_MONTHS, type DueReason } from "@/lib/retention";
import { db } from "@/server/db";
import { emit } from "@/server/events";
import { requireRole } from "@/server/guard";
import { storageRoot } from "@/server/storage";
import {
  anonymiseWithStore, buildExportBundle, runRetentionWithStore,
  type AnonymisationPlan, type AnonymisationResult, type AnonymisationStore, type ExportBundle, type ExportSource, type RetentionStore, type RetentionSummary,
} from "@/server/rights-core";

export type { AnonymisationResult, ExportBundle, RetentionSummary };

/** { system: true } skips the role check. Only server code (cron route, candidate portal) may pass it. */
export type RightsOptions = { system?: boolean };
export type AnonymiseTarget = string | { applicationId: string } | { candidateId: string };

async function actor(options?: RightsOptions): Promise<string | null> {
  if (options?.system === true) return null;
  return (await requireRole(...rolesFor("data.manage"))).id;
}

// ---------- Storage ----------

async function deleteStoredFile(key: string): Promise<void> {
  const safe = path.normalize(key);
  if (path.isAbsolute(safe) || safe.startsWith("..")) return;
  try {
    await unlink(path.join(/* turbopackIgnore: true */ storageRoot(), safe));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
  }
}

// ---------- Export ----------

const appInclude = {
  job: { select: { title: true } },
  documents: { orderBy: { createdAt: "asc" as const } },
  consents: { orderBy: { grantedAt: "asc" as const } },
  evaluations: { orderBy: { createdAt: "asc" as const } },
  scorecards: { orderBy: { createdAt: "asc" as const } },
  interviews: { orderBy: { scheduledAt: "asc" as const } },
  offer: true,
};

async function loadExportSource(candidateId: string, onlyApplicationId?: string): Promise<ExportSource | null> {
  const candidate = await db.candidate.findUnique({ where: { id: candidateId } });
  if (!candidate) return null;
  const apps = await db.application.findMany({
    where: { candidateId, ...(onlyApplicationId ? { id: onlyApplicationId } : {}) },
    include: appInclude,
    orderBy: { createdAt: "asc" },
  });
  const events = await db.event.findMany({
    where: { subjectType: "Application", subjectId: { in: apps.map((a) => a.id) } },
    orderBy: { at: "asc" },
  });
  return {
    candidate,
    applications: apps.map((a) => ({
      ...a,
      jobTitle: a.job?.title ?? null,
      offer: a.offer ? { ...a.offer, amount: a.offer.amount === null ? null : a.offer.amount.toString() } : null,
    })),
    events,
  };
}

/** JSON copy of everything held about the candidate for one application (FR-M17-01). */
export async function exportApplicationData(applicationId: string, options?: RightsOptions): Promise<ExportBundle> {
  const actorId = await actor(options);
  const app = await db.application.findUnique({ where: { id: applicationId }, select: { candidateId: true } });
  if (!app) throw new Error("Application not found");
  const source = await loadExportSource(app.candidateId, applicationId);
  if (!source) throw new Error("Candidate not found");
  await emit(actorId, "data.exported", "Application", applicationId, { scope: "application" });
  return buildExportBundle(source, "application", new Date());
}

/** JSON copy of everything held about a candidate across all their applications. */
export async function exportCandidateData(candidateId: string, options?: RightsOptions): Promise<ExportBundle> {
  const actorId = await actor(options);
  const source = await loadExportSource(candidateId);
  if (!source) throw new Error("Candidate not found");
  await emit(actorId, "data.exported", "Candidate", candidateId, { scope: "candidate", applications: source.applications.length });
  return buildExportBundle(source, "candidate", new Date());
}

// ---------- Anonymisation ----------

function dbAnonymisationStore(): AnonymisationStore {
  return {
    snapshot: async (candidateId) => {
      const c = await db.candidate.findUnique({
        where: { id: candidateId },
        select: {
          id: true, email: true, name: true, phone: true,
          applications: {
            select: {
              id: true, rejectionReason: true,
              documents: { select: { id: true, storageKey: true } },
              evaluations: { select: { id: true, criteria: true } },
              scorecards: { select: { id: true } },
              interviews: { select: { id: true } },
              offer: { select: { id: true } },
            },
          },
        },
      });
      if (!c) return null;
      return {
        candidate: { id: c.id, email: c.email, name: c.name, phone: c.phone },
        applications: c.applications.map((a) => ({ id: a.id, rejectionReason: a.rejectionReason })),
        documents: c.applications.flatMap((a) => a.documents),
        evaluations: c.applications.flatMap((a) => a.evaluations),
        scorecardIds: c.applications.flatMap((a) => a.scorecards.map((s) => s.id)),
        interviewIds: c.applications.flatMap((a) => a.interviews.map((i) => i.id)),
        offerIds: c.applications.flatMap((a) => (a.offer ? [a.offer.id] : [])),
      };
    },
    apply: async (p: AnonymisationPlan) => {
      await db.$transaction(async (tx) => {
        await tx.documentChunk.deleteMany({ where: { applicationId: { in: p.applicationIds } } });
        await tx.document.updateMany({ where: { id: { in: p.documentIds } }, data: { text: null, storageKey: "", filename: "removed" } });
        for (const r of p.applicationReasons) await tx.application.update({ where: { id: r.id }, data: { rejectionReason: r.rejectionReason } });
        for (const e of p.evaluations) {
          await tx.aiEvaluation.update({
            where: { id: e.id },
            data: { summary: e.summary, strengths: e.strengths as never, concerns: e.concerns as never, questions: e.questions as never, criteria: e.criteria as never },
          });
        }
        await tx.scorecard.updateMany({ where: { id: { in: p.scorecardIds } }, data: { notes: null } });
        await tx.interview.updateMany({ where: { id: { in: p.interviewIds } }, data: { notes: null } });
        await tx.offer.updateMany({ where: { id: { in: p.offerIds } }, data: { amount: null } });
        // Last: once the email is a placeholder the candidate counts as anonymised.
        await tx.candidate.update({ where: { id: p.candidateId }, data: p.candidate });
      });
    },
    deleteFile: deleteStoredFile,
  };
}

async function candidateIdOf(target: AnonymiseTarget): Promise<string | null> {
  if (typeof target === "object" && "candidateId" in target) return target.candidateId;
  const applicationId = typeof target === "string" ? target : target.applicationId;
  const app = await db.application.findUnique({ where: { id: applicationId }, select: { candidateId: true } });
  if (app) return app.candidateId;
  // A bare string may also be a candidate id.
  return typeof target === "string" && (await db.candidate.findUnique({ where: { id: target }, select: { id: true } })) ? target : null;
}

/** Irreversible and idempotent. Anonymises the candidate as a whole: all their applications, documents and evaluations. */
async function anonymiseCandidateInternal(candidateId: string, actorId: string | null, reason: string): Promise<AnonymisationResult | null> {
  const result = await anonymiseWithStore(dbAnonymisationStore(), candidateId);
  if (result && !result.alreadyAnonymised) {
    await emit(actorId, "data.anonymised", "Candidate", candidateId, {
      reason, applications: result.applications, documents: result.documents, filesDeleted: result.filesDeleted,
    });
  }
  return result;
}

/**
 * FR-M17-02. Accepts an application id or candidate id (string, or { applicationId } / { candidateId }).
 * Replaces name, email and phone, deletes resume files, document text and chunks, wipes evaluation text and
 * free-text notes; keeps stage, stageChangedAt, counts and events.
 */
export async function startAnonymisation(target: AnonymiseTarget, options?: RightsOptions): Promise<AnonymisationResult> {
  const actorId = await actor(options);
  const candidateId = await candidateIdOf(target);
  if (!candidateId) throw new Error("Application or candidate not found");
  const result = await anonymiseCandidateInternal(candidateId, actorId, actorId ? "admin_request" : "system_request");
  if (!result) throw new Error("Candidate not found");
  return result;
}

// ---------- Consent withdrawal ----------

/** FR-M17-04. Sets withdrawnAt on the open consent records, emits consent.withdrawn, then anonymises. Safe to repeat. */
export async function withdrawConsent(applicationId: string, options?: RightsOptions): Promise<{ withdrawn: number; anonymisation: AnonymisationResult }> {
  const actorId = await actor(options);
  const app = await db.application.findUnique({ where: { id: applicationId }, select: { candidateId: true } });
  if (!app) throw new Error("Application not found");
  const { count } = await db.consentRecord.updateMany({ where: { applicationId, withdrawnAt: null }, data: { withdrawnAt: new Date() } });
  if (count > 0) await emit(actorId, "consent.withdrawn", "Application", applicationId, { records: count });
  const anonymisation = await anonymiseCandidateInternal(app.candidateId, actorId, "consent_withdrawn");
  if (!anonymisation) throw new Error("Candidate not found");
  return { withdrawn: count, anonymisation };
}

// ---------- Retention ----------

async function runRetentionInternal(actorId: string | null): Promise<RetentionSummary> {
  const store: RetentionStore = {
    listApplications: async () => {
      const rows = await db.application.findMany({
        select: {
          id: true, candidateId: true, stage: true, stageChangedAt: true,
          candidate: { select: { email: true } },
          consents: { select: { withdrawnAt: true } },
        },
      });
      return rows.map((r) => ({
        applicationId: r.id, candidateId: r.candidateId, candidateEmail: r.candidate.email, stage: r.stage,
        stageChangedAt: r.stageChangedAt, consentWithdrawn: r.consents.some((c) => c.withdrawnAt !== null),
      }));
    },
    anonymiseCandidate: (candidateId: string, reason: DueReason) => anonymiseCandidateInternal(candidateId, actorId, reason),
  };
  const summary = await runRetentionWithStore(store, new Date());
  // Exit cases (FR-M5-07): the case and its tasks go 12 months after the last working day; the person's record stays.
  const exitRows = await db.exitCase.findMany({ select: { id: true, state: true, lastWorkingDay: true } });
  const dueExit = exitCasesDue(exitRows, new Date());
  if (dueExit.length > 0) {
    await db.$transaction([db.exitTask.deleteMany({ where: { caseId: { in: dueExit } } }), db.exitCase.deleteMany({ where: { id: { in: dueExit } } })]);
  }
  await emit(actorId, "retention.run", "Retention", "daily", { ...summary, exitCasesPurged: dueExit.length, months: RETENTION_MONTHS });
  return summary;
}

/**
 * FR-M17-03. System job: called with no arguments by the cron routes (secret-protected there). Writes one event per run.
 * Pass { system: false } to require a signed-in Owner/Admin instead.
 */
export async function runRetention(options: RightsOptions = { system: true }): Promise<RetentionSummary> {
  return runRetentionInternal(await actor(options));
}

/** The admin button: requires a signed-in Owner/Admin. */
export async function runRetentionNow(): Promise<RetentionSummary> {
  return runRetentionInternal(await actor({ system: false }));
}

// ---------- Admin page reads ----------

export type CandidateLookup = { id: string; name: string; email: string; applications: number; anonymised: boolean };

export async function findCandidateByEmail(email: string): Promise<CandidateLookup | null> {
  await requireRole(...rolesFor("data.manage"));
  const c = await db.candidate.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: { id: true, name: true, email: true, _count: { select: { applications: true } } },
  });
  if (!c) return null;
  return { id: c.id, name: c.name, email: c.email, applications: c._count.applications, anonymised: c.email.endsWith("@anonymised.invalid") };
}

export async function lastRetentionRun(): Promise<{ at: string; considered: number; anonymised: number } | null> {
  await requireRole(...rolesFor("data.manage"));
  const e = await db.event.findFirst({ where: { verb: "retention.run" }, orderBy: { at: "desc" } });
  if (!e) return null;
  const m = (e.meta ?? {}) as { considered?: number; anonymised?: number };
  return { at: e.at.toISOString(), considered: m.considered ?? 0, anonymised: m.anonymised ?? 0 };
}
