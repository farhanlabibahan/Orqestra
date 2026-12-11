// Reporting-line helpers (FR-M2-02, FR-M2-04). Pure code. Owner: Person A.
// `managerOf` maps an employee id to the id of their manager (or null/undefined for none).

export type ManagerOf = (employeeId: string) => string | null | undefined;

/** True when making `managerId` the manager of `employeeId` would create a loop (including self-management). */
export function wouldCreateLoop(employeeId: string, managerId: string | null, managerOf: ManagerOf): boolean {
  if (!managerId) return false;
  const seen = new Set<string>();
  let cursor: string | null | undefined = managerId;
  while (cursor) {
    if (cursor === employeeId) return true;
    if (seen.has(cursor)) return true; // an existing loop above: refuse rather than spin
    seen.add(cursor);
    cursor = managerOf(cursor);
  }
  return false;
}

/** Everyone who reports to `rootId`, directly or through others. Does not include the root. */
export function descendants(rootId: string, employees: { id: string; managerId: string | null }[]): Set<string> {
  const children = new Map<string, string[]>();
  for (const e of employees) {
    if (!e.managerId) continue;
    children.set(e.managerId, [...(children.get(e.managerId) ?? []), e.id]);
  }
  const out = new Set<string>();
  const queue = [...(children.get(rootId) ?? [])];
  while (queue.length) {
    const id = queue.pop()!;
    if (out.has(id) || id === rootId) continue;
    out.add(id);
    queue.push(...(children.get(id) ?? []));
  }
  return out;
}
