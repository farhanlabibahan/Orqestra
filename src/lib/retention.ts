// Retention rules (M17, FR-M17-03, NFR-11). Pure: no database, no clock. Owner: Person A.
// To change the default retention period, change RETENTION_MONTHS below.

/** Default retention after the last stage change of a closed (rejected or withdrawn) application. */
export const RETENTION_MONTHS = 12;

/** Seven full days after withdrawal before automatic anonymisation. */
export const WITHDRAWAL_GRACE_DAYS = 7;

export const ANON_NAME = "Anonymised candidate";
export const ANON_DOMAIN = "anonymised.invalid";
export const anonEmail = (candidateId: string) => `anon-${candidateId}@${ANON_DOMAIN}`;
export const isAnonymisedEmail = (email: string) => email.toLowerCase().endsWith(`@${ANON_DOMAIN}`);

export type RetentionApplication = {
  applicationId: string;
  candidateId: string;
  candidateEmail: string;
  stage: string;
  stageChangedAt: Date;
  /** Most recent consent or portal withdrawal for this application. */
  withdrawnAt: Date | null;
};

export type DueReason = "consent_withdrawn" | "retention_expired";

/** Closed cases with a known closure or conservative legacy anchor older than the retention period. */
export function exitCasesDue(cases: { id: string; state: string; closedAt: Date | null; legacyRetentionAnchorAt: Date | null }[], now: Date, months: number = RETENTION_MONTHS): string[] {
  const cutoff = retentionCutoff(now, months);
  return cases.filter((c) => {
    const anchor = c.closedAt ?? c.legacyRetentionAnchorAt;
    return c.state === "DONE" && anchor !== null && anchor < cutoff;
  }).map((c) => c.id);
}

export function retentionCutoff(now: Date, months: number = RETENTION_MONTHS): Date {
  const d = new Date(now.getTime());
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}

/** An application is closed for retention when it was rejected (this includes withdrawn_by_candidate). */
export const isClosed = (stage: string) => stage === "REJECTED";

export type RetentionDecision = {
  /** Applications looked at (those of candidates not yet anonymised). */
  considered: number;
  /** Candidates to anonymise, with the reason. A candidate's data is anonymised as a whole. */
  due: { candidateId: string; reason: DueReason; applicationIds: string[] }[];
};

/**
 * A candidate is due when consent was withdrawn on any application, or when every application of
 * theirs is closed and past the cutoff (an open or hired application keeps the candidate's data).
 * Candidates that are already anonymised are skipped, which makes the job safe to repeat.
 */
export function decideRetention(apps: RetentionApplication[], now: Date, months: number = RETENTION_MONTHS): RetentionDecision {
  const cutoff = retentionCutoff(now, months);
  const byCandidate = new Map<string, RetentionApplication[]>();
  for (const a of apps) {
    if (isAnonymisedEmail(a.candidateEmail)) continue;
    byCandidate.set(a.candidateId, [...(byCandidate.get(a.candidateId) ?? []), a]);
  }
  const due: RetentionDecision["due"] = [];
  let considered = 0;
  for (const [candidateId, list] of byCandidate) {
    considered += list.length;
    const applicationIds = list.map((a) => a.applicationId);
    const withdrawals = list.flatMap((a) => a.withdrawnAt ? [a.withdrawnAt.getTime()] : []);
    if (withdrawals.length) {
      if (Math.max(...withdrawals) <= now.getTime() - WITHDRAWAL_GRACE_DAYS * 86_400_000) {
        due.push({ candidateId, reason: "consent_withdrawn", applicationIds });
      }
    } else if (list.every((a) => isClosed(a.stage) && a.stageChangedAt.getTime() <= cutoff.getTime())) {
      due.push({ candidateId, reason: "retention_expired", applicationIds });
    }
  }
  return { considered, due };
}
