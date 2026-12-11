import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { DayStatusChip } from "@/components/attendance/StatusChip";
import { Card } from "@/components/ui/Card";
import { shiftMonth, type MonthSummary } from "@/lib/attendance-summary";
import { fmtDate, fmtTime } from "@/lib/format";
import type { DayLine } from "@/server/hr/attendance";

const label = (ym: string) => new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${ym}-15T12:00:00Z`));

/** One person's month: totals on top, one line per day below. `base` is the page path the month links go to. */
export function MonthView({ ym, base, extra = "", lines, summary, tz }: { ym: string; base: string; extra?: string; lines: DayLine[]; summary: MonthSummary; tz: string }) {
  const href = (m: string) => `${base}?${extra}month=${m}`;
  const stat = (n: string | number, l: string) => (
    <div><dd className="text-[22px] font-semibold tabular-nums text-ink">{n}</dd><dt className="text-[13px] text-muted">{l}</dt></div>
  );
  return (
    <Card>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-[17px] font-semibold text-ink">{label(ym)}</h2>
        <div className="flex gap-1">
          <Link href={href(shiftMonth(ym, -1))} aria-label="Previous month" className="inline-flex size-9 items-center justify-center rounded-control text-muted hover:bg-tint hover:text-ink"><ChevronLeft size={18} aria-hidden /></Link>
          <Link href={href(shiftMonth(ym, 1))} aria-label="Next month" className="inline-flex size-9 items-center justify-center rounded-control text-muted hover:bg-tint hover:text-ink"><ChevronRight size={18} aria-hidden /></Link>
        </div>
      </div>
      <dl className="mb-5 grid grid-cols-2 gap-4 sm:grid-cols-5">
        {stat(summary.presentDays, "Days present")}
        {stat(summary.hours, "Hours worked")}
        {stat(summary.lateDays, "Late")}
        {stat(summary.absentDays, "Absent")}
        {stat(summary.leaveDays, "On leave")}
      </dl>
      <ul className="divide-y divide-line">
        {lines.filter((d) => d.status !== "upcoming").map((d) => (
          <li key={d.date} className="grid grid-cols-[1fr_auto] items-center gap-3 py-2.5 sm:grid-cols-[160px_1fr_auto]">
            <span className="text-ink">{fmtDate(d.date, tz)}</span>
            <span className="hidden text-[13px] tabular-nums text-muted sm:block">{d.checkIn ? `${fmtTime(d.checkIn, tz)} – ${fmtTime(d.checkOut, tz)}${d.hours ? ` · ${d.hours} h` : ""}` : ""}</span>
            <DayStatusChip status={d.status} />
          </li>
        ))}
      </ul>
    </Card>
  );
}
