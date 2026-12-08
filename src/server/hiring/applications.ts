// Candidate and application writes (Plan 7.2). Owner: Person C.
// PHASE 0 STUBS. Consumed by B's CSV importer (M21) in Week 4.

export async function upsertCandidate(_input: { email: string; name: string; phone?: string }): Promise<{ id: string }> {
  throw new Error("upsertCandidate is not implemented until Phase 1 (C)");
}

export async function createApplication(_input: { jobId: string; candidateId: string; source?: string }): Promise<{ id: string }> {
  throw new Error("createApplication is not implemented until Phase 1 (C)");
}
