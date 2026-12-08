// Employee writes (Plan 6.2). Owner: Person A.
// PHASE 0 STUB. Consumed by B's CSV importer (M21) in Week 4.

export async function createEmployee(_input: {
  email: string;
  name: string;
  title: string;
  departmentId?: string;
  managerId?: string;
  startDate: string; // ISO YYYY-MM-DD
  role: "OWNER" | "ADMIN" | "MANAGER" | "RECRUITER" | "EMPLOYEE";
}): Promise<{ id: string }> {
  throw new Error("createEmployee is not implemented until Phase 1 (A)");
}
