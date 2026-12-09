// Personal calendar feed: a long random link per person (FR-M22-02). Owner: Person A.
// Calendar apps cannot sign in, so the link itself is the credential: 32 random bytes, only the SHA-256 is stored
// (a LoginToken of kind ICS, no expiry), and making a new link revokes the old one. Anyone with the link can read
// the feed, so it carries names and dates only, never leave reasons or types.
import { buildIcs, type IcsEvent } from "@/lib/ics";
import { getEnv } from "@/env";
import { db } from "@/server/db";
import { requireRole } from "@/server/guard";
import { hashToken, newToken } from "@/server/auth-tokens";
import { descendants } from "@/lib/org-tree";

const FAR = new Date("2100-01-01T00:00:00Z");
const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Creates (or replaces) the signed-in person's feed link. The raw token is shown once. */
export async function createFeedLink(): Promise<{ link: string }> {
  const actor = await requireRole();
  const t = newToken();
  await db.$transaction([
    db.loginToken.deleteMany({ where: { kind: "ICS", userId: actor.id } }),
    db.loginToken.create({ data: { kind: "ICS", userId: actor.id, tokenHash: t.hash, expiresAt: FAR } }),
  ]);
  return { link: `${getEnv().APP_URL.replace(/\/$/, "")}/api/ics/${t.raw}` };
}

export async function hasFeedLink(): Promise<boolean> {
  const actor = await requireRole();
  return (await db.loginToken.count({ where: { kind: "ICS", userId: actor.id } })) > 0;
}

/** The calendar text for a feed token, or null when the token is unknown. No sign-in: the token is the credential. */
export async function renderFeed(rawToken: string): Promise<string | null> {
  const row = await db.loginToken.findUnique({ where: { tokenHash: hashToken(rawToken) } });
  if (!row || row.kind !== "ICS" || !row.userId) return null;
  const user = await db.user.findUnique({ where: { id: row.userId }, select: { id: true, role: true, active: true, name: true } });
  if (!user?.active) return null;

  const all = await db.employee.findMany({ select: { id: true, userId: true, managerId: true } });
  const mine = all.find((e) => e.userId === user.id);
  let ids: Set<string>;
  if (user.role === "OWNER" || user.role === "ADMIN") ids = new Set(all.map((e) => e.id));
  else if (user.role === "MANAGER" && mine) ids = new Set([mine.id, ...descendants(mine.id, all)]);
  else ids = new Set(mine ? [mine.id] : []);

  const since = new Date(Date.now() - 30 * 86_400_000);
  const leave = await db.leaveRequest.findMany({
    where: { state: "APPROVED", employeeId: { in: [...ids] }, endDate: { gte: since } },
    include: { employee: { select: { user: { select: { name: true } } } } },
  });
  const events: IcsEvent[] = leave.map((r) => ({
    kind: "allday", uid: `leave-${r.id}`, summary: `${r.employee.user.name}: away`, startDate: iso(r.startDate), endDate: iso(r.endDate),
  }));

  // Interviews: for the people who run hiring, and for anyone named as an interviewer.
  const interviews = await db.interview.findMany({
    where: { scheduledAt: { gte: since }, ...(["OWNER", "ADMIN", "RECRUITER"].includes(user.role) ? {} : { interviewerIds: { has: user.id } }) },
    include: { application: { select: { job: { select: { title: true } } } } },
  });
  for (const i of interviews) {
    events.push({ kind: "timed", uid: `interview-${i.id}`, summary: `Interview: ${i.application.job.title}`, start: i.scheduledAt, minutes: 45, description: `Mode: ${i.mode}` });
  }
  return buildIcs(events, { name: `Orqestra: ${user.name}` });
}
