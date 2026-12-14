// Dashboard data (M1). Owner: Person A. Reads only; every figure comes from the database.
import { DateTime } from "luxon";
import { db } from "@/server/db";

const ZONE = "Asia/Dhaka";
const isWeekend = (d: DateTime) => d.weekday === 5 || d.weekday === 6;
const dateOnly = (d: DateTime) => new Date(Date.UTC(d.year, d.month - 1, d.day));

export type Dashboard = Awaited<ReturnType<typeof getDashboard>>;

export async function getDashboard(userId: string) {
  const now = DateTime.now().setZone(ZONE);
  const today = now.startOf("day");
  const todayDate = dateOnly(today);

  // The last ten working days, oldest first, today included when it is a working day.
  const days: DateTime[] = [];
  for (let d = today; days.length < 10 && d > today.minus({ days: 30 }); d = d.minus({ days: 1 })) {
    if (!isWeekend(d)) days.unshift(d);
  }

  const [me, headcount, onNotice, presentToday, onLeave, pending, pendingCount, range, departments, jobs, holidays, events] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true, role: true, email: true } }),
    db.employee.count({ where: { status: { not: "EXITED" } } }),
    db.employee.count({ where: { status: "ON_NOTICE" } }),
    db.attendance.findMany({
      where: { workDate: todayDate },
      orderBy: { checkInAt: "desc" },
      take: 200,
      select: { late: true, checkInAt: true, employee: { select: { title: true, user: { select: { name: true } }, department: { select: { name: true } } } } },
    }),
    db.leaveRequest.findMany({
      where: { state: "APPROVED", startDate: { lte: todayDate }, endDate: { gte: todayDate } },
      select: { endDate: true, type: { select: { name: true } }, employee: { select: { user: { select: { name: true } } } } },
    }),
    db.leaveRequest.findMany({
      where: { state: "PENDING" },
      orderBy: { createdAt: "asc" },
      take: 5,
      select: { id: true, startDate: true, endDate: true, days: true, type: { select: { name: true } }, employee: { select: { user: { select: { name: true } } } } },
    }),
    db.leaveRequest.count({ where: { state: "PENDING" } }),
    days.length
      ? db.attendance.findMany({ where: { workDate: { gte: dateOnly(days[0]), lte: todayDate } }, select: { workDate: true, late: true } })
      : Promise.resolve([] as { workDate: Date; late: boolean }[]),
    db.department.findMany({ where: { mergedIntoId: null }, orderBy: { name: "asc" }, select: { name: true, _count: { select: { employees: true } } } }),
    db.job.findMany({ where: { status: "OPEN" }, orderBy: { createdAt: "desc" }, select: { title: true, department: true, workMode: true, _count: { select: { applications: true } } } }),
    db.holiday.findMany({ where: { date: { gte: todayDate } }, orderBy: { date: "asc" }, take: 2 }),
    db.event.findMany({ where: { subjectType: { not: "Logbook" } }, orderBy: { at: "desc" }, take: 6, select: { verb: true, at: true, meta: true, actor: { select: { name: true } } } }),
  ]);

  const perDay = new Map<string, { present: number; late: number }>();
  for (const r of range) {
    const k = r.workDate.toISOString().slice(0, 10);
    const cur = perDay.get(k) ?? { present: 0, late: 0 };
    cur.present += 1;
    if (r.late) cur.late += 1;
    perDay.set(k, cur);
  }
  const series = days.map((d) => {
    const v = perDay.get(d.toISODate()!) ?? { present: 0, late: 0 };
    return {
      label: d.toFormat("ccc d"),
      full: d.toFormat("cccc, d LLLL"),
      present: v.present,
      late: v.late,
      pct: headcount ? Math.round((v.present / headcount) * 100) : 0,
    };
  });
  const counted = series.filter((s) => s.present > 0);
  const averagePct = counted.length ? Math.round(counted.reduce((a, s) => a + s.pct, 0) / counted.length) : 0;

  return {
    me: me ?? { name: "there", role: "EMPLOYEE", email: "" },
    todayLabel: today.toFormat("cccc, d LLLL"),
    weekend: isWeekend(today),
    headcount,
    onNotice,
    present: presentToday.length,
    late: presentToday.filter((p) => p.late).length,
    checkIns: presentToday.slice(0, 5).map((p) => ({
      name: p.employee.user.name,
      title: p.employee.title,
      department: p.employee.department?.name ?? "",
      time: p.checkInAt ? DateTime.fromJSDate(p.checkInAt).setZone(ZONE).toFormat("h:mm a") : "",
      late: p.late,
    })),
    onLeave: onLeave.map((l) => ({
      name: l.employee.user.name,
      type: l.type.name,
      until: DateTime.fromJSDate(l.endDate, { zone: "utc" }).toFormat("d LLL"),
    })),
    pendingCount,
    pending: pending.map((p) => {
      const a = DateTime.fromJSDate(p.startDate, { zone: "utc" });
      const b = DateTime.fromJSDate(p.endDate, { zone: "utc" });
      return {
        id: p.id,
        name: p.employee.user.name,
        type: p.type.name,
        range: a.hasSame(b, "day") ? a.toFormat("d LLL") : `${a.toFormat("d LLL")} to ${b.toFormat("d LLL")}`,
        days: p.days,
      };
    }),
    series,
    averagePct,
    departments: departments.map((d) => ({ name: d.name, count: d._count.employees })),
    jobs: jobs.map((j) => ({ title: j.title, department: j.department ?? "", mode: j.workMode, applicants: j._count.applications })),
    holidays: holidays.map((h) => {
      const d = DateTime.fromJSDate(h.date, { zone: "utc" });
      return { name: h.name, date: d.toFormat("d LLL"), inDays: Math.round(d.startOf("day").diff(DateTime.fromObject({ year: today.year, month: today.month, day: today.day }, { zone: "utc" }), "days").days) };
    }),
    activity: events.map((e) => ({
      verb: e.verb,
      actor: e.actor?.name ?? "Someone",
      meta: (e.meta ?? {}) as Record<string, unknown>,
      ago: DateTime.fromJSDate(e.at).setZone(ZONE).toRelative({ base: now }) ?? "",
    })),
  };
}
