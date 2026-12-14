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
  return writeDepartment(actor.id, "department.updated", (tx) => tx.department.update({ where: { id }, data: { name } }));
}

export async function listManagedDepartments() {
  await requireRole(...rolesFor("employees.manage"));
  return db.department.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, _count: { select: { employees: true } } },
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
