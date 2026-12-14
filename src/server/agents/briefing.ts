import { DateTime } from "luxon";
import type { Policy } from "@/lib/hr-policy";
import { db } from "@/server/db";
import { getHolidaySet, getPolicy } from "@/server/hr/policy";
import { sendMail } from "@/server/mail";
import { attendanceMetrics } from "./attendance-metrics";
import { readStageAgeRules, stageAgeFilters } from "./stage-age";

export function briefingSunday(now: Date, zone: string) {
  const local = DateTime.fromJSDate(now, { zone });
  return local.weekday === 7 && local.hour >= 8 ? local.startOf("day") : null;
}

async function briefingText(sunday: DateTime, now: Date, policy: Policy, holidays: Set<string>) {
  const past = sunday.minus({ days: 7 });
  const ageFilters = stageAgeFilters(now, readStageAgeRules());
  const [attendance, pending, exit, stuck] = await Promise.all([
    attendanceMetrics(past.toISODate()!, sunday.toISODate()!, policy, holidays),
    db.leaveRequest.count({ where: { state: "PENDING" } }),
    db.exitTask.count({ where: { state: "OPEN", case: { state: "OPEN" } } }),
    ageFilters.length ? db.application.count({ where: { OR: ageFilters } }) : Promise.resolve(null),
  ]);
  const { expected, present, late } = attendance;
  return [
    `Weekly briefing · ${past.toFormat("d LLL")}–${sunday.minus({ days: 1 }).toFormat("d LLL yyyy")}`,
    `Attendance rate: ${expected ? `${Math.round(present * 100 / expected)}% (${present}/${expected} scheduled employee-days)` : "No scheduled employee-days"}`,
    `Late arrivals: ${late}`,
    `Pending leave requests: ${pending}`,
    `Open exit tasks: ${exit}`,
    `Stuck applications: ${stuck ?? "Stage-age thresholds are not configured"}`,
  ].join("\n");
}

export async function sendWeeklyBriefing(now = new Date(), send = sendMail): Promise<{ sent: number }> {
  const [owners, policy, holidays] = await Promise.all([
    db.user.findMany({ where: { role: "SUPER_ADMIN", active: true }, select: { id: true, email: true, timeZone: true } }),
    getPolicy(), getHolidaySet(),
  ]);
  const textByDate = new Map<string, string>();
  let sent = 0;
  for (const owner of owners) {
    const zone = owner.timeZone && DateTime.fromJSDate(now, { zone: owner.timeZone }).isValid ? owner.timeZone : policy.timezone;
    const sunday = briefingSunday(now, zone);
    if (!sunday) continue;
    const day = sunday.toISODate()!;
    const where = { verb: "briefing.sent", subjectType: "User", subjectId: owner.id, at: {
      gte: sunday.toJSDate(), lt: sunday.plus({ days: 7 }).toJSDate(),
    } };
    if (await db.event.findFirst({ where, select: { id: true } })) continue;
    let text = textByDate.get(day);
    if (!text) {
      text = await briefingText(sunday, now, policy, holidays);
      textByDate.set(day, text);
    }
    const mailed = await db.$transaction(async (tx) => {
      const [lock] = await tx.$queryRaw<{ held: boolean }[]>`
        SELECT pg_try_advisory_xact_lock(hashtext(${owner.id}), hashtext(${`weekly-briefing:${day}`})) AS held
      `;
      if (!lock?.held || await tx.event.findFirst({ where, select: { id: true } })) return false;
      const result = await send(owner.email, "Orqestra weekly briefing", text);
      if (!result.sent) return false;
      await tx.event.create({ data: { verb: "briefing.sent", subjectType: "User", subjectId: owner.id, at: now, meta: { week: day } } });
      return true;
    }, { timeout: 15_000 });
    if (mailed) sent++;
  }
  return { sent };
}
