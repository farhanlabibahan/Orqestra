import { connection } from "next/server";
import { CheckInPanel } from "@/components/attendance/CheckInPanel";
import { DayStatusChip } from "@/components/attendance/StatusChip";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { MonthView } from "@/components/attendance/MonthView";
import { isMonth } from "@/lib/attendance-summary";
import { fmtDate, fmtTime } from "@/lib/format";
import { localDate } from "@/lib/hr-policy";
import { can } from "@/lib/roles";
import { auth } from "@/server/auth";
import { getMonth, getMyToday, getTeamToday } from "@/server/hr/attendance";
import { getPolicy } from "@/server/hr/policy";
import { getLocale, getT } from "@/server/i18n";
import { db } from "@/server/db";

export const instant = false;

export default async function AttendancePage({ searchParams }: { searchParams: Promise<{ month?: string; date?: string }> }) {
  await connection();
  const t = await getT();
  const locale = await getLocale();
  const sp = await searchParams;
  const session = await auth();
  const role = session?.user.role as Parameters<typeof can>[1];
  const [today, policy] = await Promise.all([getMyToday(), getPolicy()]);
  const hasRecord = Boolean(await db.employee.findUnique({ where: { userId: session!.user.id }, select: { id: true } }));
  const ym = isMonth(sp.month) ? sp.month : localDate(new Date(), policy).slice(0, 7);
  const month = hasRecord ? await getMonth("me", ym) : null;
  const day = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date! : localDate(new Date(), policy);
  const team = can("attendance.view_team", role) ? await getTeamToday(day) : [];
  const counts = team.reduce<Record<string, number>>((m, p) => ((m[p.status] = (m[p.status] ?? 0) + 1), m), {});

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("attendance.title")} />
      <Card>
        <CheckInPanel today={today} tz={policy.timezone} />
      </Card>

      {team.length > 0 ? (
        <Card>
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <form className="flex items-center gap-2">
              <h2 className="text-[17px] font-semibold text-ink">{day === localDate(new Date(), policy) ? t("attendance.today") : fmtDate(day, policy.timezone, locale)}</h2>
              <input type="date" name="date" defaultValue={day} aria-label={t("attendance.pick_day")} className="h-9 rounded-control border border-line bg-surface px-2 text-[13px] text-ink outline-none focus:border-brand" />
              <button type="submit" className="h-9 rounded-control border border-line px-3 text-[13px] text-ink hover:bg-tint">{t("attendance.show")}</button>
            </form>
            <p className="text-[13px] text-muted tabular-nums">
              {t("attendance.team_counts", { onTime: counts.on_time ?? 0, late: counts.late ?? 0, absent: counts.absent ?? 0, leave: counts.on_leave ?? 0 })}
            </p>
          </div>
          <ul className="divide-y divide-line">
            {team.map((p) => (
              <li key={p.employeeId} className="flex items-center justify-between gap-4 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-ink">{p.name}</p>
                  <p className="truncate text-[13px] text-muted">{p.title}</p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-[13px] tabular-nums text-muted">{fmtTime(p.checkIn, policy.timezone, locale)}</span>
                  <DayStatusChip status={p.status} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {month ? <MonthView ym={ym} base="/attendance" lines={month.lines} summary={month.summary} tz={policy.timezone} /> : null}
    </div>
  );
}
