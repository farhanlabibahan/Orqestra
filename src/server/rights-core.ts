// Data rights rules (M17): export bundle, anonymisation plan, retention run. Pure with injected stores.
// No database or file access here; src/server/rights.ts connects these to Prisma and storage. Owner: Person A.
import { ANON_NAME, anonEmail, decideRetention, isAnonymisedEmail, type DueReason, type RetentionApplication } from "@/lib/retention";

const iso = (d: Date | null) => (d ? d.toISOString() : null);

/** Internal staff notes are never exported when they start with one of these markers. */
export const SENSITIVE_NOTE_MARKER = /^\s*\[(sensitive|internal)\]/i;
export const isSensitiveNote = (note: string | null) => !!note && SENSITIVE_NOTE_MARKER.test(note);

/** Only these event meta keys are exported (stage history); everything else may hold staff free text. */
const STAGE_META_KEYS = ["from", "to", "stage", "reason", "jobId", "noticeVersion"];

// ---------- Export ----------

export type ExportSource = {
  candidate: { id: string; name: string; email: string; phone: string | null; createdAt: Date };
  applications: {
    id: string;
    jobId: string;
    jobTitle: string | null;
    candidateId: string;
    stage: string;
    stageChangedAt: Date;
    source: string | null;
    rejectionReason: string | null;
    createdAt: Date;
    documents: { id: string; kind: string; filename: string; mime: string; text: string | null; createdAt: Date }[];
    consents: { id: string; purpose: string; noticeVersion: string; grantedAt: Date; withdrawnAt: Date | null }[];
    evaluations: {
      id: string; model: string; promptVersion: string; summary: string; strengths: unknown; concerns: unknown;
      questions: unknown; criteria: unknown; createdAt: Date;
    }[];
    scorecards: { id: string; ratings: unknown; recommendation: number; notes: string | null; createdAt: Date }[];
    interviews: { id: string; scheduledAt: Date; interviewerIds: string[]; mode: string; notes: string | null; meetingDetails?: string | null }[];
    offer: { id: string; currency: string; amount: string | number | null; state: string; createdAt: Date; decidedAt: Date | null } | null;
  }[];
  events: { at: Date; verb: string; subjectId: string; meta: unknown }[];
};

export type ExportBundle = {
  format: "orqestra.data-export.v1";
  generatedAt: string;
  scope: "application" | "candidate";
  candidate: { id: string; name: string; email: string; phone: string | null; createdAt: string };
  applications: unknown[];
  stageHistory: { at: string; applicationId: string; event: string; detail: Record<string, unknown> }[];
};

function pickMeta(meta: unknown): Record<string, unknown> {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return {};
  const out: Record<string, unknown> = {};
  for (const k of STAGE_META_KEYS) {
    const v = (meta as Record<string, unknown>)[k];
    if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") out[k] = v;
  }
  return out;
}

/**
 * Builds the JSON copy. Only rows of source.candidate are included (applications of other candidates and
 * their events are dropped even if passed in). Files are listed by name, never embedded. Internal staff
 * notes marked sensitive and staff ids are left out.
 */
export function buildExportBundle(source: ExportSource, scope: "application" | "candidate", now: Date): ExportBundle {
  const apps = source.applications.filter((a) => a.candidateId === source.candidate.id);
  const appIds = new Set(apps.map((a) => a.id));
  return {
    format: "orqestra.data-export.v1",
    generatedAt: now.toISOString(),
    scope,
    candidate: {
      id: source.candidate.id,
      name: source.candidate.name,
      email: source.candidate.email,
      phone: source.candidate.phone,
      createdAt: source.candidate.createdAt.toISOString(),
    },
    applications: apps.map((a) => ({
      id: a.id,
      job: { id: a.jobId, title: a.jobTitle },
      stage: a.stage,
      stageChangedAt: a.stageChangedAt.toISOString(),
      source: a.source,
      rejectionReason: a.rejectionReason,
      createdAt: a.createdAt.toISOString(),
      documents: a.documents.map((d) => ({
        id: d.id, kind: d.kind, filename: d.filename, mime: d.mime, extractedText: d.text, uploadedAt: d.createdAt.toISOString(),
      })),
      consents: a.consents.map((c) => ({
        id: c.id, purpose: c.purpose, noticeVersion: c.noticeVersion, grantedAt: c.grantedAt.toISOString(), withdrawnAt: iso(c.withdrawnAt),
      })),
      evaluations: a.evaluations.map((e) => ({
        id: e.id, model: e.model, promptVersion: e.promptVersion, summary: e.summary, strengths: e.strengths,
        concerns: e.concerns, questions: e.questions, criteria: e.criteria, createdAt: e.createdAt.toISOString(),
      })),
      scorecards: a.scorecards.map((s) => ({
        id: s.id, ratings: s.ratings, recommendation: s.recommendation,
        notes: isSensitiveNote(s.notes) ? null : s.notes, createdAt: s.createdAt.toISOString(),
      })),
      interviews: a.interviews.map((i) => ({
        id: i.id, scheduledAt: i.scheduledAt.toISOString(), mode: i.mode, interviewerCount: i.interviewerIds.length,
        meetingDetails: i.meetingDetails ?? null,
        notes: isSensitiveNote(i.notes) ? null : i.notes,
      })),
      offer: a.offer
        ? { id: a.offer.id, currency: a.offer.currency, amount: a.offer.amount === null ? null : String(a.offer.amount), state: a.offer.state, createdAt: a.offer.createdAt.toISOString(), decidedAt: iso(a.offer.decidedAt) }
        : null,
    })),
    stageHistory: source.events
      .filter((e) => appIds.has(e.subjectId))
      .sort((x, y) => x.at.getTime() - y.at.getTime())
      .map((e) => ({ at: e.at.toISOString(), applicationId: e.subjectId, event: e.verb, detail: pickMeta(e.meta) })),
  };
}

// ---------- Anonymisation ----------

export type AnonymisationSnapshot = {
  candidate: { id: string; email: string; name: string; phone: string | null };
  applications: { id: string; rejectionReason: string | null }[];
  documents: { id: string; storageKey: string }[];
  evaluations: { id: string; criteria: unknown }[];
  scorecardIds: string[];
  interviewIds: string[];
  offerIds: string[];
};

export type AnonymisationPlan = {
  noop: boolean;
  candidateId: string;
  candidate: { name: string; email: string; phone: null };
  fileKeys: string[];
  documentIds: string[];
  applicationReasons: { id: string; rejectionReason: string | null }[];
  evaluations: { id: string; summary: string; strengths: unknown[]; concerns: unknown[]; questions: unknown[]; criteria: unknown }[];
  scorecardIds: string[];
  interviewIds: string[];
  offerIds: string[];
  applicationIds: string[];
};

export const REMOVED_TEXT = "Removed";
const REASON_CODE = /^[a-z][a-z0-9_]{0,63}$/;

/** Free-text rejection reasons are removed; machine codes such as withdrawn_by_candidate are kept for reports. */
export function scrubReason(reason: string | null): string | null {
  if (reason === null) return null;
  return REASON_CODE.test(reason) ? reason : REMOVED_TEXT;
}

/** Keeps id, label, must and status of each criterion so counts still work; drops quotes and source links. */
export function scrubCriteria(criteria: unknown): unknown {
  if (!Array.isArray(criteria)) return [];
  return criteria.map((c) => {
    const o = (c && typeof c === "object" ? c : {}) as Record<string, unknown>;
    return { id: o.id ?? null, label: o.label ?? null, must: o.must ?? null, status: o.status ?? null, quote: null, sourceType: null, sourceId: null, verifiedById: o.verifiedById ?? null, verifiedAt: o.verifiedAt ?? null };
  });
}

export function planAnonymisation(s: AnonymisationSnapshot): AnonymisationPlan {
  return {
    noop: isAnonymisedEmail(s.candidate.email),
    candidateId: s.candidate.id,
    candidate: { name: ANON_NAME, email: anonEmail(s.candidate.id), phone: null },
    fileKeys: [...new Set(s.documents.map((d) => d.storageKey).filter((k) => k.length > 0 && k !== "inline"))],
    documentIds: s.documents.map((d) => d.id),
    applicationIds: s.applications.map((a) => a.id),
    applicationReasons: s.applications.map((a) => ({ id: a.id, rejectionReason: scrubReason(a.rejectionReason) })),
    evaluations: s.evaluations.map((e) => ({ id: e.id, summary: REMOVED_TEXT, strengths: [], concerns: [], questions: [], criteria: scrubCriteria(e.criteria) })),
    scorecardIds: s.scorecardIds,
    interviewIds: s.interviewIds,
    offerIds: s.offerIds,
  };
}

export type AnonymisationStore = {
  snapshot(candidateId: string): Promise<AnonymisationSnapshot | null>;
  /** Applies every change in one transaction. The candidate row is changed last so a failed run can be repeated. */
  apply(plan: AnonymisationPlan): Promise<boolean>;
  /** Deletes queued files and acknowledges successes; missing files are safe to retry. */
  deletePending(candidateId: string): Promise<number>;
};

export type AnonymisationResult = {
  candidateId: string;
  alreadyAnonymised: boolean;
  applications: number;
  documents: number;
  filesDeleted: number;
};

export class FileDeletionPending extends Error {
  constructor(public readonly candidateId: string, public readonly applications: number, public readonly documents: number) {
    super("Some candidate files could not be removed; deletion remains queued");
  }
}

export async function anonymiseWithStore(store: AnonymisationStore, candidateId: string): Promise<AnonymisationResult | null> {
  const snap = await store.snapshot(candidateId);
  if (!snap) return null;
  const plan = planAnonymisation(snap);
  if (plan.noop) {
    const filesDeleted = await store.deletePending(candidateId);
    return { candidateId, alreadyAnonymised: true, applications: plan.applicationIds.length, documents: 0, filesDeleted };
  }
  if (!(await store.apply(plan))) return null;
  let filesDeleted: number;
  try {
    filesDeleted = await store.deletePending(candidateId);
  } catch {
    throw new FileDeletionPending(candidateId, plan.applicationIds.length, plan.documentIds.length);
  }
  return { candidateId, alreadyAnonymised: false, applications: plan.applicationIds.length, documents: plan.documentIds.length, filesDeleted };
}

// ---------- Retention run ----------

export type RetentionSummary = { considered: number; anonymised: number; candidates: number };

export type RetentionStore = {
  listApplications(): Promise<RetentionApplication[]>;
  anonymiseCandidate(candidateId: string, reason: DueReason): Promise<AnonymisationResult | null>;
};

export async function runRetentionWithStore(store: RetentionStore, now: Date, months?: number): Promise<RetentionSummary> {
  const decision = decideRetention(await store.listApplications(), now, months);
  let anonymised = 0;
  let candidates = 0;
  for (const d of decision.due) {
    const r = await store.anonymiseCandidate(d.candidateId, d.reason);
    if (r && !r.alreadyAnonymised) {
      candidates += 1;
      anonymised += d.applicationIds.length;
    }
  }
  return { considered: decision.considered, anonymised, candidates };
}
