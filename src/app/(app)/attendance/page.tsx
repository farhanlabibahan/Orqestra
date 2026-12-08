import { connection } from "next/server";
import { CheckInPanel } from "@/components/attendance/CheckInPanel";
import { DayStatusChip } from "@/components/attendance/StatusChip";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { MonthView } from "@/components/attendance/MonthView";
import { isMonth } from "@/lib/attendance-summary";
import { fmtTime } from "@/lib/format";
import { localDate } from "@/lib/hr-policy";
import { can } from "@/lib/roles";
import { auth } from "@/server/auth";
import { getMonth, getMyToday, getTeamToday } from "@/server/hr/attendance";
import { getPolicy } from "@/server/hr/policy";
import { db } from "@/server/db";

export const instant = false;

export default async function AttendancePage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  await connection();
  const sp = await searchParams;
  const session = await auth();
  const role = session?.user.role as Parameters<typeof can>[1];
  const [today, policy] = await Promise.all([getMyToday(), getPolicy()]);
  const hasRecord = Boolean(await db.employee.findUnique({ where: { userId: session!.user.id }, select: { id: true } }));
  const ym = isMonth(sp.month) ? sp.month : localDate(new Date(), policy).slice(0, 7);
  const month = hasRecord ? await getMonth("me", ym) : null;
  const team = can("attendance.view_team", role) ? await getTeamToday() : [];
  const counts = team.reduce<Record<string, number>>((m, t) => ((m[t.status] = (m[t.status] ?? 0) + 1), m), {});

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Attendance" />
      <Card>
        <CheckInPanel today={today} tz={policy.timezone} />
      </Card>

      {team.length > 0 ? (
        <Card>
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[17px] font-semibold text-ink">Today</h2>
            <p className="text-[13px] text-muted tabular-nums">
              {counts.on_time ?? 0} on time · {counts.late ?? 0} late · {counts.absent ?? 0} absent · {counts.on_leave ?? 0} on leave
            </p>
          </div>
          <ul className="divide-y divide-line">
            {team.map((t) => (
              <li key={t.employeeId} className="flex items-center justify-between gap-4 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-ink">{t.name}</p>
                  <p className="truncate text-[13px] text-muted">{t.title}</p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-[13px] tabular-nums text-muted">{fmtTime(t.checkIn, policy.timezone)}</span>
                  <DayStatusChip status={t.status} />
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
