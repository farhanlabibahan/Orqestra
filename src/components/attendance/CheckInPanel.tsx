"use client";
import { LogIn, LogOut } from "lucide-react";
import { useState, useTransition } from "react";
import { checkInAction, checkOutAction } from "@/app/(app)/attendance/actions";
import { Button } from "@/components/ui/Button";
import { StatusPill } from "@/components/ui/Status";
import { fmtTime } from "@/lib/format";
import type { TodayState } from "@/server/hr/attendance";

export function CheckInPanel({ today, tz }: { today: TodayState; tz: string }) {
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
          <p className="text-ink">Today is not a working day.</p>
        ) : today.checkedInAt ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-ink">
              In at <span className="font-semibold tabular-nums">{fmtTime(today.checkedInAt, tz)}</span>
              {today.checkedOutAt ? <> · out at <span className="font-semibold tabular-nums">{fmtTime(today.checkedOutAt, tz)}</span></> : null}
            </p>
            <StatusPill tone={today.late ? "warning" : "success"}>{today.late ? "Late" : "On time"}</StatusPill>
          </div>
        ) : (
          <p className="text-ink">You have not checked in yet.</p>
        )}
        {error ? <p role="alert" className="mt-2 text-[13px] text-danger">{error}</p> : null}
      </div>
      {today.workingDay && !done ? (
        today.checkedInAt ? (
          <Button variant="secondary" disabled={pending} onClick={() => run(checkOutAction)} leading={<LogOut size={16} aria-hidden />}>
            {pending ? "Saving" : "Check out"}
          </Button>
        ) : (
          <Button disabled={pending} onClick={() => run(checkInAction)} leading={<LogIn size={16} aria-hidden />}>
            {pending ? "Saving" : "Check in"}
          </Button>
        )
      ) : null}
    </div>
  );
}
