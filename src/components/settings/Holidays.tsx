"use client";
import { Trash2 } from "lucide-react";
import { useActionState, useTransition } from "react";
import { addHolidayAction, removeHolidayAction, type SettingsState } from "@/app/(app)/settings/actions";
import { Button } from "@/components/ui/Button";
import { fmtDate } from "@/lib/format";

const field = "h-11 rounded-control border border-line bg-surface px-3 text-[15px] text-ink outline-none focus:border-brand";

export function Holidays({ holidays }: { holidays: { id: string; name: string; date: string }[] }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(addHolidayAction, {});
  const [removing, start] = useTransition();
  return (
    <div className="flex max-w-[640px] flex-col gap-4">
      <form action={action} className="flex flex-wrap items-end gap-3">
        <div><label htmlFor="hname" className="mb-1.5 block text-[13px] font-medium text-ink">Name</label><input id="hname" name="name" required className={field} /></div>
        <div><label htmlFor="hdate" className="mb-1.5 block text-[13px] font-medium text-ink">Date</label><input id="hdate" name="date" type="date" required className={field} /></div>
        <Button type="submit" disabled={pending}>Add</Button>
      </form>
      {state.error ? <p role="alert" className="text-[13px] text-danger">{state.error}</p> : null}
      {holidays.length === 0 ? <p className="text-muted">No holidays yet.</p> : (
        <ul className="divide-y divide-line">
          {holidays.map((h) => (
            <li key={h.id} className="flex items-center justify-between py-2.5">
              <span className="text-ink">{h.name}</span>
              <span className="flex items-center gap-3">
                <span className="text-[13px] text-muted tabular-nums">{fmtDate(h.date)}</span>
                <button type="button" disabled={removing} aria-label={`Remove ${h.name}`} onClick={() => start(() => removeHolidayAction(h.id))} className="inline-flex size-9 items-center justify-center rounded-control text-muted hover:bg-tint hover:text-danger">
                  <Trash2 size={16} aria-hidden />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
