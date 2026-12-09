"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { DayStatusChip } from "@/components/attendance/StatusChip";
import { useLocale, useT } from "@/components/i18n/I18nProvider";
import { Card } from "@/components/ui/Card";
import { shiftMonth, type MonthSummary } from "@/lib/attendance-summary";
import { fmtDate, fmtMonth, fmtTime } from "@/lib/format";
import type { DayLine } from "@/server/hr/attendance";

/** One person's month: totals on top, one line per day below. `base` is the page path the month links go to. */
export function MonthView({ ym, base, extra = "", lines, summary, tz }: { ym: string; base: string; extra?: string; lines: DayLine[]; summary: MonthSummary; tz: string }) {
  const t = useT();
  const locale = useLocale();
  const href = (m: string) => `${base}?${extra}month=${m}`;
  const stat = (n: string | number, l: string) => (
    <div><dd className="text-[22px] font-semibold tabular-nums text-ink">{n}</dd><dt className="text-[13px] text-muted">{l}</dt></div>
  );
  return (
    <Card>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-[17px] font-semibold text-ink">{fmtMonth(ym, locale)}</h2>
        <div className="flex gap-1">
          <Link href={href(shiftMonth(ym, -1))} aria-label={t("attendance.prev_month")} className="inline-flex size-9 items-center justify-center rounded-control text-muted hover:bg-tint hover:text-ink"><ChevronLeft size={18} aria-hidden /></Link>
          <Link href={href(shiftMonth(ym, 1))} aria-label={t("attendance.next_month")} className="inline-flex size-9 items-center justify-center rounded-control text-muted hover:bg-tint hover:text-ink"><ChevronRight size={18} aria-hidden /></Link>
        </div>
      </div>
      <dl className="mb-5 grid grid-cols-2 gap-4 sm:grid-cols-5">
        {stat(summary.presentDays, t("attendance.days_present"))}
        {stat(summary.hours, t("attendance.hours_worked"))}
        {stat(summary.lateDays, t("status.late"))}
        {stat(summary.absentDays, t("status.absent"))}
        {stat(summary.leaveDays, t("status.on_leave"))}
      </dl>
      <ul className="divide-y divide-line">
        {lines.filter((d) => d.status !== "upcoming").map((d) => (
          <li key={d.date} className="grid grid-cols-[1fr_auto] items-center gap-3 py-2.5 sm:grid-cols-[160px_1fr_auto]">
            <span className="text-ink">{fmtDate(d.date, tz, locale)}</span>
            <span className="hidden text-[13px] tabular-nums text-muted sm:block">{d.checkIn ? `${fmtTime(d.checkIn, tz, locale)} – ${fmtTime(d.checkOut, tz, locale)}${d.hours ? ` · ${t("attendance.hours_short", { n: d.hours })}` : ""}` : ""}</span>
            <DayStatusChip status={d.status} />
          </li>
        ))}
      </ul>
    </Card>
  );
}
