import { rolesFor } from "@/lib/roles";
import { dbForWorkspace } from "@/server/db";
import { requireRole } from "@/server/guard";
import { getSignedInUser } from "@/server/current-user";

export const ACCOUNT_PAGE_SIZE = 25;

/** Returns only directory fields and a password-present flag, never a password hash. */
export async function listLogbookAccounts(query: unknown, requestedPage: unknown) {
  await requireRole(...rolesFor("logbook.view"));
  const viewer = await getSignedInUser();
  if (!viewer) throw new Error("A workspace session is required");
  const client = dbForWorkspace(viewer.workspace);
  const q = typeof query === "string" ? query.trim().slice(0, 100) : "";
  const pageNumber = typeof requestedPage === "string" && /^\d{1,6}$/.test(requestedPage) ? Number(requestedPage) : 1;
  const match = { contains: q, mode: "insensitive" as const };
  const where = q ? { OR: [{ name: match }, { email: match }, { employee: { title: match } }] } : {};
  const total = await client.user.count({ where });
  const pages = Math.max(1, Math.ceil(total / ACCOUNT_PAGE_SIZE));
  const page = Math.min(Math.max(1, pageNumber), pages);
  const users = await client.user.findMany({
    where, orderBy: [{ name: "asc" }, { id: "asc" }], skip: (page - 1) * ACCOUNT_PAGE_SIZE, take: ACCOUNT_PAGE_SIZE,
    select: { id: true, name: true, email: true, role: true, active: true, onboardingPending: true, employee: { select: { id: true, title: true } } },
  });
  const withPassword = await client.user.findMany({
    where: { id: { in: users.map((u) => u.id) }, passwordHash: { not: null } }, select: { id: true },
  });
  const ids = new Set(withPassword.map(({ id }) => id));
  return { q, page, pages, total, rows: users.map((u) => ({ ...u, hasPassword: ids.has(u.id) })) };
}
