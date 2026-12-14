// Audit log reads (FR-M1-08). Owner: Person A. Admin and Owner only.
import { rolesFor } from "@/lib/roles";
import { db } from "@/server/db";
import { requireRole } from "@/server/guard";

export type AuditFilter = { verb?: string; actor?: string; from?: string; to?: string; page?: number };
export const AUDIT_PAGE_SIZE = 50;

export async function listAudit(f: AuditFilter) {
  await requireRole(...rolesFor("audit.view"));
  const where = {
    subjectType: { not: "Logbook" },
    ...(f.verb ? { verb: f.verb } : {}),
    ...(f.actor ? { actorId: f.actor } : {}),
    ...(f.from || f.to
      ? { at: { ...(f.from ? { gte: new Date(`${f.from}T00:00:00+06:00`) } : {}), ...(f.to ? { lte: new Date(`${f.to}T23:59:59+06:00`) } : {}) } }
      : {}),
  };
  const page = Math.max(1, f.page ?? 1);
  const [rows, total, actors, verbs] = await Promise.all([
    db.event.findMany({ where, orderBy: { at: "desc" }, take: AUDIT_PAGE_SIZE, skip: (page - 1) * AUDIT_PAGE_SIZE, include: { actor: { select: { name: true } } } }),
    db.event.count({ where }),
    db.user.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.event.findMany({ where: { subjectType: { not: "Logbook" } }, distinct: ["verb"], select: { verb: true }, orderBy: { verb: "asc" } }),
  ]);
  return {
    total,
    page,
    pages: Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE)),
    actors,
    verbs: verbs.map((v) => v.verb),
    rows: rows.map((r) => ({ id: r.id, at: r.at.toISOString(), verb: r.verb, actor: r.actor?.name ?? "System", subject: `${r.subjectType} ${r.subjectId.slice(0, 8)}` })),
  };
}
