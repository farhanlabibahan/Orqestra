import { Prisma } from "@prisma/client";
import { rolesFor } from "@/lib/roles";
import { db } from "@/server/db";
import { requireRole } from "@/server/guard";

export class DepartmentError extends Error {}

function parseName(input: unknown): string {
  const name = typeof input === "string" ? input.trim() : "";
  if (!name || name.length > 120) throw new DepartmentError("Enter a department name of 1 to 120 characters.");
  return name;
}

export async function createDepartment(input: unknown) {
  const actor = await requireRole(...rolesFor("employees.manage"));
  const name = parseName(input);
  return writeDepartment(actor.id, "department.created", (tx) => tx.department.create({ data: { name } }));
}

export async function renameDepartment(id: unknown, input: unknown) {
  const actor = await requireRole(...rolesFor("employees.manage"));
  if (typeof id !== "string" || !id.trim()) throw new DepartmentError("Choose a department to edit.");
  const name = parseName(input);
  return writeDepartment(actor.id, "department.updated", (tx) => tx.department.update({ where: { id, mergedIntoId: null }, data: { name } }));
}

export async function mergeDepartments(input: {
  sourceId: unknown;
  targetId: unknown;
  confirmation: unknown;
  expectedTargetName: unknown;
}) {
  const actor = await requireRole("SUPER_ADMIN");
  const { sourceId, targetId } = input;
  if (typeof sourceId !== "string" || !sourceId.trim() || typeof targetId !== "string" || !targetId.trim()) {
    throw new DepartmentError("Choose both departments to merge.");
  }
  if (sourceId === targetId) throw new DepartmentError("Choose two different departments.");
  try {
    // Deterministic row locks serialize merges with each other and with the
    // assignment triggers. READ COMMITTED is deliberate: after waiting for an
    // in-flight assignment's SHARE lock, reassignment must see its committed row
    // rather than an earlier serializable snapshot.
    return await db.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Department" WHERE "id" IN (${sourceId}, ${targetId}) ORDER BY "id" FOR UPDATE`);
      const departments = await tx.department.findMany({ where: { id: { in: [sourceId, targetId] } } });
      const source = departments.find((department) => department.id === sourceId);
      const target = departments.find((department) => department.id === targetId);
      if (!source || !target) throw new DepartmentError("One of those departments no longer exists.");
      if (source.mergedIntoId || target.mergedIntoId) throw new DepartmentError("Choose active departments; one has already been merged.");
      if (input.confirmation !== source.name) throw new DepartmentError("Type the source department name exactly to confirm.");
      if (input.expectedTargetName !== target.name) throw new DepartmentError("The target department name changed. Refresh and confirm again.");

      // Never rewrite published agent versions or silently widen their scope.
      // Paused agents are included because they can resume with the same spec.
      const liveAgents = await tx.agentDefinition.findMany({
        where: { status: { in: ["PUBLISHED", "PAUSED"] } },
        select: { name: true, versions: { orderBy: { number: "desc" }, take: 1, select: { spec: true } } },
      });
      for (const agent of liveAgents) {
        const spec = agent.versions[0]?.spec;
        if (!spec || typeof spec !== "object" || Array.isArray(spec)) continue;
        const scope = spec.scope;
        if (!scope || typeof scope !== "object" || Array.isArray(scope)) continue;
        if (Array.isArray(scope.departmentIds) && scope.departmentIds.includes(sourceId)) {
          throw new DepartmentError(`Update the department scope of live agent "${agent.name}" before merging.`);
        }
      }

      // No status filter: departed employees and other historical records move too.
      const employees = await tx.employee.updateMany({ where: { departmentId: sourceId }, data: { departmentId: targetId } });
      const jobs = await tx.job.updateMany({ where: { department: source.name }, data: { department: target.name } });
      await tx.department.update({ where: { id: sourceId, mergedIntoId: null }, data: { mergedIntoId: targetId, mergedAt: new Date() } });
      const result = { sourceId, targetId, sourceName: source.name, targetName: target.name, employeesMoved: employees.count, jobsUpdated: jobs.count };
      await tx.event.create({
        data: { actorId: actor.id, verb: "department.merged", subjectType: "Department", subjectId: sourceId, meta: result },
      });
      return result;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2034", "P2025"].includes(error.code)) {
      throw new DepartmentError("Departments changed during the merge. Refresh and confirm again.");
    }
    throw error;
  }
}

export async function listManagedDepartments(includeMerged = false) {
  await requireRole(...rolesFor("employees.manage"));
  return db.department.findMany({
    where: includeMerged ? {} : { mergedIntoId: null },
    orderBy: { name: "asc" },
    select: { id: true, name: true, mergedIntoId: true, mergedAt: true, mergedInto: { select: { id: true, name: true } }, _count: { select: { employees: true } } },
  });
}

async function writeDepartment(
  actorId: string,
  verb: "department.created" | "department.updated",
  write: (tx: Prisma.TransactionClient) => Promise<{ id: string; name: string }>,
) {
  try {
    return await db.$transaction(async (tx) => {
      const department = await write(tx);
      await tx.event.create({
        data: { actorId, verb, subjectType: "Department", subjectId: department.id, meta: { name: department.name } },
      });
      return department;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") throw new DepartmentError("A department with that name already exists.");
      if (error.code === "P2025") throw new DepartmentError("That department no longer exists.");
    }
    throw error;
  }
}