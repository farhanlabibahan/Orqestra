// Organisation policy and holiday loading (Plan 4.1, 6.1). Owner: Person A.
// PHASE 0 STUB. Interface frozen for Person B (task_distribution section 4).
import { DEFAULT_POLICY, type Policy } from "@/lib/hr-policy";

/** Returns the organisation's policy row. Phase 1 reads OrgPolicy from the database. */
export async function getPolicy(): Promise<Policy> {
  return DEFAULT_POLICY;
}

/** ISO dates (YYYY-MM-DD) of holidays. Phase 1 reads the Holiday table. */
export async function getHolidaySet(): Promise<Set<string>> {
  return new Set<string>();
}
