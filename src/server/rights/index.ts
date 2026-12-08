// Data rights and retention (M17, Plan 5.6). Owner: Person A.
// PHASE 0 STUBS with frozen signatures. Consumers: C (portal, M16), B (cron).

/** Replaces name, email, phone, files, text and chunks; keeps aggregate counts. */
export async function startAnonymisation(_applicationId: string): Promise<void> {
  throw new Error("startAnonymisation is not implemented until Phase 4 (M17)");
}

/** JSON bundle for one application: candidate fields, documents, evaluations, scorecards, stage history. */
export async function exportApplicationData(_applicationId: string): Promise<unknown> {
  throw new Error("exportApplicationData is not implemented until Phase 4 (M17)");
}

/** Daily job: anonymises closed applications past the retention period. Called by /api/cron/retention. */
export async function runRetention(): Promise<{ anonymised: number }> {
  return { anonymised: 0 };
}
