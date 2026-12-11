// Interviews (M14, FR-M14-03, -04). Owner: Person C.
// Times are entered in Dhaka time, stored in UTC, and offered as an .ics file to each interviewer.
import { z } from "zod";
import { db } from "@/server/db";
import { requireRole, type SessionUser } from "@/server/guard";
import { emitHiring } from "./pipeline";

export const MODES = ["video", "onsite", "phone"] as const;
export const MODE_LABEL: Record<(typeof MODES)[number], string> = { video: "Video call", onsite: "On site", phone: "Phone" };
export const MAX_INTERVIEWERS = 5;
export const DURATION_MIN = 60;
export const LOAD_DAYS = 14;
export const INTERVIEWER_ROLES = ["MANAGER", "RECRUITER", "ADMIN", "OWNER"] as const;
const DHAKA_OFFSET_MIN = 6 * 60; // Asia/Dhaka is UTC+6 all year (no daylight saving).

export const INTERVIEW_MSG = {
  when: "Choose a date and time.",
  past: "Choose a time in the future.",
  far: "Choose a time within the next year.",
  who: "Choose at least one interviewer.",
  tooMany: `Choose at most ${MAX_INTERVIEWERS} interviewers.`,
  badWho: "One of the interviewers cannot interview. Choose active managers, recruiters, admins or owners.",
  mode: "Choose video call, on site or phone.",
  notFound: "This application could not be found.",
  closed: "This application is closed. Interviews cannot be added.",
} as const;

/** "2026-12-20T10:30" typed in Dhaka time, to a UTC Date. Null when it is not a valid time. */
export function dhakaLocalToUtc(local: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local.trim());
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const utc = Date.UTC(y, mo - 1, d, h, mi) - DHAKA_OFFSET_MIN * 60_000;
  const back = new Date(utc + DHAKA_OFFSET_MIN * 60_000);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d || back.getUTCHours() !== h) return null;
  return new Date(utc);
}

export const interviewInput = z.object({
  applicationId: z.string().min(1),
  when: z.string(),
  interviewerIds: z.array(z.string().min(1)),
  mode: z.enum(MODES, { error: INTERVIEW_MSG.mode }),
});
export type InterviewInput = z.input<typeof interviewInput>;

export type InterviewStore = {
  application(id: string): Promise<{ id: string; stage: string } | null>;
  /** The ids, from `ids`, of active users who may interview. */
  eligible(ids: string[]): Promise<string[]>;
  create(i: { applicationId: string; scheduledAt: Date; interviewerIds: string[]; mode: string }): Promise<{ id: string }>;
};

export type InterviewResult = { ok: true; id: string; scheduledAt: Date } | { ok: false; error: string };

export async function scheduleInterviewWith(
  deps: { store: InterviewStore; emit: typeof emitHiring; now?: () => Date },
  actor: Pick<SessionUser, "id">,
  input: InterviewInput,
): Promise<InterviewResult> {
  const parsed = interviewInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? INTERVIEW_MSG.when };
  const { applicationId, when, mode } = parsed.data;
  const at = dhakaLocalToUtc(when);
  if (!at) return { ok: false, error: INTERVIEW_MSG.when };
  const now = (deps.now ?? (() => new Date()))();
  if (at.getTime() <= now.getTime()) return { ok: false, error: INTERVIEW_MSG.past };
  if (at.getTime() > now.getTime() + 366 * 86_400_000) return { ok: false, error: INTERVIEW_MSG.far };
  const ids = [...new Set(parsed.data.interviewerIds)];
  if (ids.length === 0) return { ok: false, error: INTERVIEW_MSG.who };
  if (ids.length > MAX_INTERVIEWERS) return { ok: false, error: INTERVIEW_MSG.tooMany };
  const app = await deps.store.application(applicationId);
  if (!app) return { ok: false, error: INTERVIEW_MSG.notFound };
  if (app.stage === "REJECTED" || app.stage === "HIRED") return { ok: false, error: INTERVIEW_MSG.closed };
  const ok = new Set(await deps.store.eligible(ids));
  if (ids.some((id) => !ok.has(id))) return { ok: false, error: INTERVIEW_MSG.badWho };
  const row = await deps.store.create({ applicationId, scheduledAt: at, interviewerIds: ids, mode });
  await deps.emit(actor.id, "interview.scheduled", "Application", applicationId, { interviewId: row.id, at: at.toISOString() });
  return { ok: true, id: row.id, scheduledAt: at };
}

export const prismaInterviewStore: InterviewStore = {
  application: (id) => db.application.findUnique({ where: { id }, select: { id: true, stage: true } }),
  eligible: async (ids) =>
    (await db.user.findMany({ where: { id: { in: ids }, active: true, role: { in: [...INTERVIEWER_ROLES] } }, select: { id: true } })).map((u) => u.id),
  create: (i) => db.interview.create({ data: i, select: { id: true } }),
};

/** Recruiter, Admin and Owner. */
export async function scheduleInterview(input: InterviewInput): Promise<InterviewResult> {
  const user = await requireRole("RECRUITER", "ADMIN", "OWNER");
  return scheduleInterviewWith({ store: prismaInterviewStore, emit: emitHiring }, user, input);
}

// ---- load ----

/** Interviews per interviewer from `now` to `now + days`. Interviewers with none are not listed. */
export function loadFrom(interviews: { scheduledAt: Date; interviewerIds: string[] }[], now: Date, days = LOAD_DAYS): Record<string, number> {
  const end = now.getTime() + days * 86_400_000;
  const out: Record<string, number> = {};
  for (const i of interviews) {
    const t = i.scheduledAt.getTime();
    if (t < now.getTime() || t >= end) continue;
    for (const id of new Set(i.interviewerIds)) out[id] = (out[id] ?? 0) + 1;
  }
  return out;
}

/** Everyone who can interview, with their interview count for the next 14 days. */
export async function interviewerLoad(now = new Date()) {
  await requireRole("RECRUITER", "ADMIN", "OWNER", "MANAGER");
  const [people, upcoming] = await Promise.all([
    db.user.findMany({ where: { active: true, role: { in: [...INTERVIEWER_ROLES] } }, select: { id: true, name: true, role: true }, orderBy: { name: "asc" } }),
    db.interview.findMany({
      where: { scheduledAt: { gte: now, lt: new Date(now.getTime() + LOAD_DAYS * 86_400_000) } },
      select: { scheduledAt: true, interviewerIds: true },
    }),
  ]);
  const load = loadFrom(upcoming, now);
  return people.map((p) => ({ ...p, upcoming: load[p.id] ?? 0 }));
}

export async function listInterviews(applicationId: string) {
  await requireRole("RECRUITER", "ADMIN", "OWNER", "MANAGER");
  const rows = await db.interview.findMany({ where: { applicationId }, orderBy: { scheduledAt: "asc" } });
  const ids = [...new Set(rows.flatMap((r) => r.interviewerIds))];
  const names = ids.length ? Object.fromEntries((await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })).map((u) => [u.id, u.name])) : {};
  return rows.map((r) => ({
    id: r.id,
    scheduledAt: r.scheduledAt,
    mode: r.mode,
    interviewerIds: r.interviewerIds,
    interviewers: r.interviewerIds.map((id) => (names[id] as string | undefined) ?? "Former user"),
  }));
}

// ---- calendar file ----

function icsDate(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}
function icsText(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1");
}
/** Lines longer than 75 octets are folded (RFC 5545 3.1). */
function fold(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let cur = "";
  for (const ch of line) {
    if (new TextEncoder().encode(cur + ch).length > (parts.length ? 74 : 75)) {
      parts.push(cur);
      cur = "";
    }
    cur += ch;
  }
  parts.push(cur);
  return parts.join("\r\n ");
}

/** One VEVENT in UTC. No candidate email or résumé content: the file may sit in a personal calendar. */
export function icsFor(i: {
  id: string; scheduledAt: Date; mode: string; candidateName: string; jobTitle: string; organiser: string; attendee?: { name: string; email: string };
  appUrl?: string; now?: Date;
}): string {
  const end = new Date(i.scheduledAt.getTime() + DURATION_MIN * 60_000);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Orqestra//Hiring//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:interview-${i.id}@orqestra`,
    `DTSTAMP:${icsDate(i.now ?? new Date())}`,
    `DTSTART:${icsDate(i.scheduledAt)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${icsText(`Interview: ${i.candidateName} for ${i.jobTitle}`)}`,
    `DESCRIPTION:${icsText(`${MODE_LABEL[i.mode as keyof typeof MODE_LABEL] ?? i.mode} interview, ${DURATION_MIN} minutes. Organised by ${i.organiser}.`)}`,
    ...(i.appUrl ? [`URL:${i.appUrl}`] : []),
    ...(i.attendee ? [`ATTENDEE;CN=${icsText(i.attendee.name)};ROLE=REQ-PARTICIPANT:mailto:${i.attendee.email}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}
