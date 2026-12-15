// Scorecards (M14, FR-M14-02). Owner: Person C.
// One scorecard per interviewer per application. Ratings from 1 to 4 for every job criterion, and an overall
// recommendation from 1 to 4. Notes are sensitive: they are shown only to the hiring team (Recruiter, Admin,
// Owner) and to their author, and never leave through the API or the candidate portal.
import { z } from "zod";
import { db } from "@/server/db";
import { requireRole, type SessionUser } from "@/server/guard";
import type { RoleName } from "@/lib/roles";
import { emitHiring } from "./pipeline";

export const RATING_MIN = 1;
export const RATING_MAX = 4;
export const MAX_NOTES = 4000;
export const RATING_LABEL: Record<number, string> = { 1: "No evidence", 2: "Some evidence", 3: "Good evidence", 4: "Strong evidence" };
export const RECOMMENDATION_LABEL: Record<number, string> = { 1: "Do not hire", 2: "Lean no", 3: "Lean yes", 4: "Hire" };
const TEAM: RoleName[] = ["ADMIN", "SUPER_ADMIN"];

export const SCORE_MSG = {
  notFound: "This application could not be found.",
  notInterviewer: "Only the hiring team or an interviewer on this application can add a scorecard.",
  duplicate: "You have already added a scorecard for this application.",
  missing: "Rate every criterion from 1 to 4.",
  rating: "Ratings go from 1 to 4.",
  recommendation: "Choose an overall recommendation from 1 to 4.",
  notes: `Keep the notes under ${MAX_NOTES} characters.`,
} as const;

const rating = z.coerce.number().int().min(RATING_MIN).max(RATING_MAX);

export const scorecardInput = z.object({
  applicationId: z.string().min(1),
  ratings: z.record(z.string(), z.unknown()),
  recommendation: z.unknown(),
  notes: z.string().trim().max(MAX_NOTES, SCORE_MSG.notes).optional(),
});
export type ScorecardInput = z.input<typeof scorecardInput>;

export type RatingsCheck = { ok: true; ratings: Record<string, number> } | { ok: false; error: string };

/** Every criterion rated 1 to 4; ratings for unknown criteria are dropped. */
export function checkRatings(criterionIds: string[], raw: Record<string, unknown>): RatingsCheck {
  const out: Record<string, number> = {};
  for (const id of criterionIds) {
    if (raw[id] === undefined || raw[id] === "" || raw[id] === null) return { ok: false, error: SCORE_MSG.missing };
    const r = rating.safeParse(raw[id]);
    if (!r.success) return { ok: false, error: SCORE_MSG.rating };
    out[id] = r.data;
  }
  return { ok: true, ratings: out };
}

export type ScoreStore = {
  application(id: string): Promise<{ id: string; criterionIds: string[]; interviewerIds: string[] } | null>;
  hasScorecard(applicationId: string, interviewerId: string): Promise<boolean>;
  /** Must refuse a second scorecard by the same interviewer even under a race (returns null then). */
  create(i: { applicationId: string; interviewerId: string; ratings: Record<string, number>; recommendation: number; notes: string | null }, actor: Pick<SessionUser, "id" | "role">): Promise<{ id: string } | null>;
};

export type ScoreResult = { ok: true; id: string } | { ok: false; error: string };

export function canScore(actor: Pick<SessionUser, "id" | "role">, interviewerIds: string[]): boolean {
  return TEAM.includes(actor.role) || interviewerIds.includes(actor.id);
}

export async function addScorecardWith(
  deps: { store: ScoreStore; emit: typeof emitHiring },
  actor: Pick<SessionUser, "id" | "role">,
  input: ScorecardInput,
): Promise<ScoreResult> {
  const parsed = scorecardInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? SCORE_MSG.missing };
  const app = await deps.store.application(parsed.data.applicationId);
  if (!app) return { ok: false, error: actor.role === "EMPLOYEE" ? SCORE_MSG.notInterviewer : SCORE_MSG.notFound };
  if (!canScore(actor, app.interviewerIds)) return { ok: false, error: SCORE_MSG.notInterviewer };
  const ratings = checkRatings(app.criterionIds, parsed.data.ratings);
  if (!ratings.ok) return ratings;
  const rec = rating.safeParse(parsed.data.recommendation);
  if (!rec.success) return { ok: false, error: SCORE_MSG.recommendation };
  if (await deps.store.hasScorecard(app.id, actor.id)) return { ok: false, error: SCORE_MSG.duplicate };
  const row = await deps.store.create({
    applicationId: app.id, interviewerId: actor.id, ratings: ratings.ratings, recommendation: rec.data, notes: parsed.data.notes || null,
  }, actor);
  if (!row) return { ok: false, error: SCORE_MSG.duplicate };
  await deps.emit(actor.id, "scorecard.added", "Application", app.id, { scorecardId: row.id });
  return { ok: true, id: row.id };
}

export const prismaScoreStore: ScoreStore = {
  application: async (id) => {
    const a = await db.application.findUnique({
      where: { id },
      select: { id: true, job: { select: { criteria: true } }, interviews: { select: { interviewerIds: true } } },
    });
    if (!a) return null;
    const crit = Array.isArray(a.job.criteria) ? (a.job.criteria as { id?: unknown }[]) : [];
    return {
      id: a.id,
      criterionIds: crit.map((c) => c?.id).filter((x): x is string => typeof x === "string"),
      interviewerIds: [...new Set(a.interviews.flatMap((i) => i.interviewerIds))],
    };
  },
  hasScorecard: async (applicationId, interviewerId) => (await db.scorecard.count({ where: { applicationId, interviewerId } })) > 0,
  // The schema has no unique index here (A's file), so the check and insert share a serializable transaction.
  create: async (i, actor) => {
    try {
      return await db.$transaction(
        async (tx) => {
          if (actor.role === "EMPLOYEE") {
            // Lock current assignments while committing, so a concurrent reassignment cannot
            // revoke this interview between the authorization check and the scorecard insert.
            const assigned = await tx.$queryRaw<{ id: string }[]>`
              SELECT id FROM "Interview" WHERE "applicationId" = ${i.applicationId}
              AND ${actor.id} = ANY("interviewerIds") FOR UPDATE`;
            if (!assigned.length) return null;
          }
          const n = await tx.scorecard.count({ where: { applicationId: i.applicationId, interviewerId: i.interviewerId } });
          if (n > 0) return null;
          const row = await tx.scorecard.create({ data: i, select: { id: true } });
          await tx.event.create({ data: { actorId: actor.id, verb: "scorecard.added", subjectType: "Application", subjectId: i.applicationId, meta: { scorecardId: row.id } } });
          return row;
        },
        { isolationLevel: "Serializable" },
      );
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "P2034") return null;
      throw error;
    }
  },
};

/** Hiring team or a currently assigned interviewer. */
export async function addScorecard(input: ScorecardInput): Promise<ScoreResult> {
  const user = await requireRole("EMPLOYEE", "ADMIN", "SUPER_ADMIN");
  // The production store writes the event in its transaction; injected stores use the helper emitter.
  return addScorecardWith({ store: prismaScoreStore, emit: async () => null }, user, input);
}

/** Notes are dropped unless the viewer is on the hiring team or wrote the scorecard. */
export function redactNotes<T extends { interviewerId: string; notes: string | null }>(cards: T[], viewer: Pick<SessionUser, "id" | "role">): T[] {
  return cards.map((c) => (TEAM.includes(viewer.role) || c.interviewerId === viewer.id ? c : { ...c, notes: null }));
}

export async function listScorecards(applicationId: string) {
  const viewer = await requireRole("ADMIN", "SUPER_ADMIN");
  const [rows, app] = await Promise.all([
    db.scorecard.findMany({ where: { applicationId }, orderBy: { createdAt: "asc" } }),
    db.application.findUnique({ where: { id: applicationId }, select: { job: { select: { criteria: true } }, interviews: { select: { interviewerIds: true } } } }),
  ]);
  const raw = Array.isArray(app?.job.criteria) ? (app.job.criteria as { id?: unknown; label?: unknown }[]) : [];
  const criteria = raw
    .filter((c): c is { id: string; label: string } => typeof c?.id === "string" && typeof c?.label === "string")
    .map((c) => ({ id: c.id, label: c.label }));
  const interviewerIds = [...new Set(app?.interviews.flatMap((i) => i.interviewerIds) ?? [])];
  const names = rows.length
    ? Object.fromEntries((await db.user.findMany({ where: { id: { in: rows.map((r) => r.interviewerId) } }, select: { id: true, name: true } })).map((u) => [u.id, u.name]))
    : {};
  const cards = rows.map((r) => ({
    id: r.id,
    interviewerId: r.interviewerId,
    interviewerName: (names[r.interviewerId] as string | undefined) ?? "Former user",
    ratings: (r.ratings ?? {}) as Record<string, number>,
    recommendation: r.recommendation,
    notes: r.notes,
    createdAt: r.createdAt,
  }));
  return {
    cards: redactNotes(cards, viewer),
    criteria,
    mine: rows.some((r) => r.interviewerId === viewer.id),
    canAdd: canScore(viewer, interviewerIds) && !rows.some((r) => r.interviewerId === viewer.id),
  };
}
