import { profileInput } from "./audience-policy";
import { ADMIN_ROLES } from "@/lib/roles";
import { db } from "@/server/db";
import { requireRole } from "@/server/guard";

const fields = {
  id: true, name: true, email: true, phone: true, lastSignedInAt: true,
  applications: { orderBy: { createdAt: "desc" }, select: { id: true, stage: true, job: { select: { title: true } } } },
} as const;

const visible = {
  lastSignedInAt: { not: null },
  emailVerifiedAt: { not: null },
  NOT: { email: { endsWith: "@anonymised.invalid" } },
} as const;

/** Public Jobs accounts with a recorded sign-in, never staff accounts or unverified registrations. */
export async function listAudience(query: string, page: number) {
  await requireRole(...ADMIN_ROLES);
  const q = (typeof query === "string" ? query : "").trim().slice(0, 120);

  const where = { ...visible, ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { email: { contains: q, mode: "insensitive" as const } }] } : {}) };
  const total = await db.candidate.count({ where });
  const pageSize = 25;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Number.isSafeInteger(page) ? Math.max(1, Math.min(page, pages)) : 1;
  const rows = await db.candidate.findMany({
    where, orderBy: [{ lastSignedInAt: "desc" }, { id: "asc" }],
    skip: (current - 1) * pageSize, take: pageSize, select: fields,
  });
  return { rows, total, page: current, pages };
}

export async function getAudienceMember(id: string) {
  if (typeof id !== "string" || !id.trim()) return null;
  await requireRole(...ADMIN_ROLES);
  return db.candidate.findFirst({ where: { ...visible, id }, select: fields });
}

export async function updateAudienceMember(id: string, input: unknown) {
  if (typeof id !== "string" || !id.trim()) return false;
  const actor = await requireRole(...ADMIN_ROLES);
  const profile = profileInput.safeParse(input);
  if (!profile.success) return false;
  return db.$transaction(async tx => {
    const result = await tx.candidate.updateMany({ where: { ...visible, id }, data: profile.data });
    if (result.count > 1) throw new Error("Audience update matched multiple candidates");
    if (result.count === 0) return false;
    await tx.event.create({ data: { actorId: actor.id, verb: "candidate.updated", subjectType: "Candidate", subjectId: id } });
    return true;
  });
}
