// Evidence-checked review (Plan 8.10, FR-M10-01 to -07). Owner: Person C.
// The frozen exports evaluateApplication and verifyCriterion wire the database; the logic lives in
// the ...With functions so it can be tested with an in-memory store.
import { z } from "zod";
import { buildEvaluateInput } from "@/server/ai/evaluate-input";
import { modelFor, runTask } from "@/server/ai/client";
import { EVALUATE_PROMPT_VERSION } from "@/server/ai/prompts";
import type { EvaluateIn, EvaluateOut } from "@/server/ai/schemas";
import { db } from "@/server/db";
import { emit, type EventVerb } from "@/server/events";
import { requireRole } from "@/server/guard";
import { buildEvidenceItems, parseEvidenceItems, type EvidenceItem } from "@/server/hiring/evidence-status";

/** Plain-words refusals. Pages show the message as it is. */
export class EvidenceError extends Error {
  constructor(
    message: string,
    readonly code: "not_found" | "no_consent" | "no_text" | "no_criteria" | "not_verifiable",
  ) {
    super(message);
    this.name = "EvidenceError";
  }
}

export const EVIDENCE_MSG = {
  notFound: "This application could not be found.",
  noConsent: "The candidate's consent is missing or withdrawn, so this application cannot be reviewed.",
  noText: "No résumé text is available. Paste the text first.",
  noCriteria: "This job has no criteria to check against.",
  evalNotFound: "This review could not be found.",
  missing: "A missing criterion has no quote to verify.",
} as const;

const StoredCriteria = z.array(z.object({ id: z.string(), label: z.string(), must: z.boolean() }));

export type EvidenceApplication = {
  id: string;
  jobTitle: string;
  criteria: unknown;
  candidateName: string;
  consents: { withdrawnAt: Date | null }[];
  documents: { id: string; kind: string; text: string | null }[];
};

export type StoredEvaluation = { id: string; applicationId: string; criteria: unknown };

export type EvidenceStore = {
  loadApplication(id: string): Promise<EvidenceApplication | null>;
  saveEvaluation(row: {
    applicationId: string;
    model: string;
    promptVersion: string;
    summary: string;
    strengths: string[];
    concerns: string[];
    questions: string[];
    criteria: EvidenceItem[];
  }): Promise<{ id: string }>;
  loadEvaluation(id: string): Promise<StoredEvaluation | null>;
  updateCriteria(id: string, criteria: EvidenceItem[]): Promise<void>;
};

export type EvidenceDeps = {
  store: EvidenceStore;
  evaluate: (input: EvaluateIn) => Promise<EvaluateOut>;
  model: () => string;
  emit: (verb: EventVerb, subjectType: string, subjectId: string, meta?: Record<string, unknown>) => Promise<unknown>;
  now?: () => Date;
};

/** True when at least one consent exists and none has been withdrawn (FR-M10-01). */
export function hasActiveConsent(consents: { withdrawnAt: Date | null }[]): boolean {
  return consents.length > 0 && consents.every((c) => c.withdrawnAt === null);
}

export async function evaluateApplicationWith(deps: EvidenceDeps, applicationId: string): Promise<{ evaluationId: string }> {
  const app = await deps.store.loadApplication(applicationId);
  if (!app) throw new EvidenceError(EVIDENCE_MSG.notFound, "not_found");
  if (!hasActiveConsent(app.consents)) throw new EvidenceError(EVIDENCE_MSG.noConsent, "no_consent");

  const parsed = StoredCriteria.safeParse(app.criteria);
  const criteria = parsed.success ? parsed.data.slice(0, 8) : [];
  if (criteria.length === 0) throw new EvidenceError(EVIDENCE_MSG.noCriteria, "no_criteria");

  const documents = app.documents
    .filter((d) => d.text && d.text.trim().length > 0)
    .map((d) => ({ id: d.id, type: d.kind === "resume" ? ("resume" as const) : ("application" as const), text: d.text! }));
  if (documents.length === 0) throw new EvidenceError(EVIDENCE_MSG.noText, "no_text");

  // Redacted, up to 24,000 characters per source (FR-M10-02). The candidate's name is used only to redact.
  // Whole documents are sent; chunk retrieval is the Plan's first cut line (PRD 13.4 item 5).
  const input = buildEvaluateInput({ jobTitle: app.jobTitle, criteria, candidateName: app.candidateName, documents });
  const out = await deps.evaluate(input);

  // Quotes are checked against the same redacted text the model saw.
  const items = buildEvidenceItems(criteria, out.criteria, input.sources);
  const saved = await deps.store.saveEvaluation({
    applicationId,
    model: deps.model(),
    promptVersion: EVALUATE_PROMPT_VERSION,
    summary: out.summary,
    strengths: out.strengths,
    concerns: out.concerns,
    questions: out.questions,
    criteria: items,
  });
  // Ids and statuses only: never names or document text (NFR-13).
  await deps.emit("evaluation.created", "Application", applicationId, {
    evaluationId: saved.id,
    statuses: Object.fromEntries(items.map((i) => [i.id, i.status])),
  });
  return { evaluationId: saved.id };
}

export async function verifyCriterionWith(
  deps: Pick<EvidenceDeps, "store" | "emit" | "now">,
  evaluationId: string,
  criterionId: string,
  actorId: string,
): Promise<EvidenceItem> {
  const ev = await deps.store.loadEvaluation(evaluationId);
  if (!ev) throw new EvidenceError(EVIDENCE_MSG.evalNotFound, "not_found");
  const items = parseEvidenceItems(ev.criteria);
  const item = items.find((i) => i.id === criterionId);
  if (!item) throw new EvidenceError(EVIDENCE_MSG.evalNotFound, "not_found");
  if (item.status === "MISSING" || !item.quote) throw new EvidenceError(EVIDENCE_MSG.missing, "not_verifiable");
  if (item.status === "VERIFIED") return item;

  const updated: EvidenceItem = {
    ...item,
    status: "VERIFIED",
    verifiedById: actorId,
    verifiedAt: (deps.now?.() ?? new Date()).toISOString(),
  };
  await deps.store.updateCriteria(
    evaluationId,
    items.map((i) => (i.id === criterionId ? updated : i)),
  );
  await deps.emit("evaluation.criterion.verified", "AiEvaluation", evaluationId, {
    applicationId: ev.applicationId,
    criterionId,
    from: item.status,
  });
  return updated;
}

// ---------- database wiring ----------

export function prismaEvidenceStore(): EvidenceStore {
  return {
    async loadApplication(id) {
      const a = await db.application.findUnique({
        where: { id },
        select: {
          id: true,
          job: { select: { title: true, criteria: true } },
          candidate: { select: { name: true } },
          consents: { select: { withdrawnAt: true } },
          documents: { orderBy: { createdAt: "asc" }, select: { id: true, kind: true, text: true } },
        },
      });
      if (!a) return null;
      return { id: a.id, jobTitle: a.job.title, criteria: a.job.criteria, candidateName: a.candidate.name, consents: a.consents, documents: a.documents };
    },
    saveEvaluation: (row) =>
      db.aiEvaluation.create({
        data: {
          ...row,
          strengths: row.strengths as never,
          concerns: row.concerns as never,
          questions: row.questions as never,
          criteria: row.criteria as never,
        },
        select: { id: true },
      }),
    loadEvaluation: (id) => db.aiEvaluation.findUnique({ where: { id }, select: { id: true, applicationId: true, criteria: true } }),
    updateCriteria: async (id, criteria) => {
      await db.aiEvaluation.update({ where: { id }, data: { criteria: criteria as never } });
    },
  };
}

/** Recruiter, Admin or Owner. Throws AiUnavailable when the model cannot answer; the page offers the manual path. */
export async function evaluateApplication(applicationId: string, actorId: string): Promise<{ evaluationId: string }> {
  await requireRole("RECRUITER", "ADMIN", "OWNER");
  return evaluateApplicationWith(
    {
      store: prismaEvidenceStore(),
      evaluate: (input) => runTask<EvaluateOut>("evaluate", input),
      model: () => modelFor("evaluate"),
      emit: (verb, type, id, meta) => emit(actorId, verb, type, id, meta),
    },
    applicationId,
  );
}

/** Recruiter, Admin or Owner (permission matrix: "Verify AI evidence"). */
export async function verifyCriterion(evaluationId: string, criterionId: string, actorId: string): Promise<void> {
  await requireRole("RECRUITER", "ADMIN", "OWNER");
  await verifyCriterionWith(
    { store: prismaEvidenceStore(), emit: (verb, type, id, meta) => emit(actorId, verb, type, id, meta) },
    evaluationId,
    criterionId,
    actorId,
  );
}

/** Latest evaluation for an application, with its criteria validated on read (FR-M10-06). */
export async function getLatestEvaluation(applicationId: string) {
  await requireRole("RECRUITER", "ADMIN", "OWNER", "MANAGER");
  const ev = await db.aiEvaluation.findFirst({ where: { applicationId }, orderBy: { createdAt: "desc" } });
  if (!ev) return null;
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  const criteria = parseEvidenceItems(ev.criteria);
  const ids = [...new Set(criteria.map((c) => c.verifiedById).filter((x): x is string => Boolean(x)))];
  const users = ids.length ? await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } }) : [];
  return {
    id: ev.id,
    applicationId: ev.applicationId,
    model: ev.model,
    promptVersion: ev.promptVersion,
    createdAt: ev.createdAt,
    summary: ev.summary,
    strengths: list(ev.strengths),
    concerns: list(ev.concerns),
    questions: list(ev.questions),
    criteria,
    verifierNames: Object.fromEntries(users.map((u) => [u.id, u.name])) as Record<string, string>,
  };
}
