// Evidence-checked review (Plan 8.10). Owner: Person C.
// PHASE 0 STUB with the frozen signature. Phase 1 (C) implements it on top of
// runTask('evaluate') from Person B.
export async function evaluateApplication(_applicationId: string, _actorId: string): Promise<{ evaluationId: string }> {
  throw new Error("evaluateApplication is not implemented until Phase 1 (C)");
}

export async function verifyCriterion(_evaluationId: string, _criterionId: string, _actorId: string): Promise<void> {
  throw new Error("verifyCriterion is not implemented until Phase 1 (C)");
}
