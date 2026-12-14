"use client";
import { LogIn, LogOut } from "lucide-react";
import { useState, useTransition } from "react";
import { checkInAction, checkOutAction } from "@/app/(app)/portal/attendance/actions";
import { useLocale, useT } from "@/components/i18n/I18nProvider";
import { Button } from "@/components/ui/Button";
import { StatusPill } from "@/components/ui/Status";
import { fmtTime } from "@/lib/format";
import type { TodayState } from "@/server/hr/attendance";

export function CheckInPanel({ today, tz }: { today: TodayState; tz: string }) {
  const t = useT();
  const locale = useLocale();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: typeof checkInAction) =>
    start(async () => {
      setError(null);
      const r = await fn();
      if (!r.ok) setError(r.error);
    });

  const done = Boolean(today.checkedOutAt);
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        {!today.workingDay ? (
          <p className="text-ink">{t("attendance.not_working_day")}</p>
        ) : today.checkedInAt ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-ink">
              {t("attendance.in_at")} <span className="font-semibold tabular-nums">{fmtTime(today.checkedInAt, tz, locale)}</span>
              {today.checkedOutAt ? <> · {t("attendance.out_at")} <span className="font-semibold tabular-nums">{fmtTime(today.checkedOutAt, tz, locale)}</span></> : null}
            </p>
            <StatusPill tone={today.late ? "warning" : "success"}>{today.late ? t("status.late") : t("status.on_time")}</StatusPill>
          </div>
        ) : (
          <p className="text-ink">{t("attendance.not_checked_in")}</p>
        )}
        {error ? <p role="alert" className="mt-2 text-[13px] text-danger">{error}</p> : null}
      </div>
      {today.workingDay && !done ? (
        today.checkedInAt ? (
          <Button variant="secondary" disabled={pending} onClick={() => run(checkOutAction)} leading={<LogOut size={16} aria-hidden />}>
            {pending ? t("attendance.saving") : t("attendance.check_out")}
          </Button>
        ) : (
          <Button disabled={pending} onClick={() => run(checkInAction)} leading={<LogIn size={16} aria-hidden />}>
            {pending ? t("attendance.saving") : t("attendance.check_in")}
          </Button>
        )
      ) : null}
    </div>
  );
}
