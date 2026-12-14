import { redirect } from "next/navigation";
import { DateTime } from "luxon";
import { TeamMonitor } from "@/components/attendance/TeamMonitor";
import { isMonth } from "@/lib/attendance-summary";
import { connection } from "next/server";
import { DayStatusChip } from "@/components/attendance/StatusChip";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { fmtDate, fmtTime } from "@/lib/format";
import { localDate } from "@/lib/hr-policy";
import { can } from "@/lib/roles";
import { getSignedInUser } from "@/server/current-user";
import { getTeamToday, getMonth } from "@/server/hr/attendance";
import { getPolicy } from "@/server/hr/policy";
import { getLocale, getT } from "@/server/i18n";

export const instant = false;

export default async function AttendancePage({ searchParams }: { searchParams: Promise<{ month?: string; date?: string; employee?: string }> }) {
  await connection();
  const t = await getT();
  const locale = await getLocale();
  const sp = await searchParams;
  const user = await getSignedInUser();
  if (!user) redirect("/");
  if (!can("attendance.view_team", user.role)) {
    const month = sp.month ? `?month=${encodeURIComponent(sp.month)}` : "";
    redirect(`/portal/attendance${month}`);
  }
  const policy = await getPolicy();
  const day = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") && DateTime.fromISO(sp.date!).isValid ? sp.date! : localDate(new Date(), policy);
  const team = await getTeamToday(day);
  const counts = team.reduce<Record<string, number>>((m, p) => ((m[p.status] = (m[p.status] ?? 0) + 1), m), {});
  const selected = team.find((person) => person.employeeId === sp.employee);
  const month = isMonth(sp.month) ? sp.month : day.slice(0, 7);
  const history = selected ? await getMonth(selected.employeeId, month) : null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("attendance.team_title")} />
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
        <TeamMonitor key={day} team={team} timezone={policy.timezone} day={day} />
      </Card>
      {selected && history ? <Card>
        <h2 className="mb-4 text-xl font-semibold">{selected.name} · Attendance history</h2>
        <form className="mb-4 flex flex-wrap gap-2">
          <input type="hidden" name="employee" value={selected.employeeId} />
          <input type="hidden" name="date" value={day} />
          <input type="month" aria-label="History month" name="month" defaultValue={month} className="h-10 rounded-control border border-line px-3" />
          <button className="rounded-control border border-line px-4">Show history</button>
        </form>
        <p className="mb-4">{history.summary.presentDays} present · {history.summary.lateDays} late · {history.summary.absentDays} absent · {history.summary.leaveDays} on leave · {history.summary.hours} hours</p>
        <div className="overflow-x-auto"><table className="w-full text-left text-sm">
          <caption className="sr-only">Monthly attendance history</caption>
          <thead><tr>{["Date", "Check in", "Check out", "Hours", "Status"].map((label) => <th key={label} className="pb-2 pr-4">{label}</th>)}</tr></thead>
          <tbody>{history.lines.map((line) => <tr key={line.date} className="border-t border-line"><td className="py-2 pr-4">{line.date}</td><td className="pr-4">{fmtTime(line.checkIn, policy.timezone, locale)}</td><td className="pr-4">{fmtTime(line.checkOut, policy.timezone, locale)}</td><td className="pr-4">{line.hours}</td><td><DayStatusChip status={line.status} /></td></tr>)}</tbody>
        </table></div>
      </Card> : null}
    </div>
  );
}
