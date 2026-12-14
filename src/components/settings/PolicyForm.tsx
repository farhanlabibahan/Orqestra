"use client";
import { useActionState } from "react";
import { savePolicyAction, type SettingsState } from "@/app/(app)/settings/actions";
import { Button } from "@/components/ui/Button";
import { WEEKDAYS, type PolicyInput } from "@/lib/policy-schema";

const field = "h-11 w-full rounded-control border border-line bg-surface px-3 text-[15px] text-ink outline-none transition-colors duration-fast focus:border-brand aria-[invalid=true]:border-danger";

export function PolicyForm({ policy, showAiCap }: { policy: PolicyInput; showAiCap: boolean }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(savePolicyAction, {});
  const fe = state.fieldErrors ?? {};
  const label = "mb-1.5 block text-[13px] font-medium text-ink";
  const err = (k: string) => (fe[k] ? <p role="alert" className="mt-1 text-[13px] text-danger">{fe[k]}</p> : null);
  return (
    <form action={action} className="grid max-w-[640px] gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label className={label} htmlFor="timezone">Time zone</label>
        <input id="timezone" name="timezone" defaultValue={policy.timezone} aria-invalid={Boolean(fe.timezone)} className={field} />{err("timezone")}
      </div>
      <div><label className={label} htmlFor="workStart">Work starts</label><input id="workStart" name="workStart" type="time" defaultValue={policy.workStart} aria-invalid={Boolean(fe.workStart)} className={field} />{err("workStart")}</div>
      <div><label className={label} htmlFor="graceMinutes">Grace period (minutes)</label><input id="graceMinutes" name="graceMinutes" type="number" defaultValue={policy.graceMinutes} aria-invalid={Boolean(fe.graceMinutes)} className={field} />{err("graceMinutes")}</div>
      <div><label className={label} htmlFor="standardHours">Standard hours per day</label><input id="standardHours" name="standardHours" type="number" defaultValue={policy.standardHours} aria-invalid={Boolean(fe.standardHours)} className={field} />{err("standardHours")}</div>
      {showAiCap ? <div><label className={label} htmlFor="aiDailyCallCap">AI calls per day</label><input id="aiDailyCallCap" name="aiDailyCallCap" type="number" defaultValue={policy.aiDailyCallCap} aria-invalid={Boolean(fe.aiDailyCallCap)} className={field} />{err("aiDailyCallCap")}</div> : null}
      <fieldset className="sm:col-span-2">
        <legend className={label}>Weekend</legend>
        <div className="flex flex-wrap gap-2">
          {WEEKDAYS.map((d, i) => (
            <label key={d} className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-control border border-line px-3 text-[14px] text-ink has-[:checked]:border-brand has-[:checked]:bg-tint">
              <input type="checkbox" name="weekendDays" value={i} defaultChecked={policy.weekendDays.includes(i)} className="accent-action" />{d}
            </label>
          ))}
        </div>
        {err("weekendDays")}
      </fieldset>
      <div className="flex items-center gap-3 sm:col-span-2">
        <Button type="submit" disabled={pending}>{pending ? "Saving" : "Save policy"}</Button>
        {state.ok ? <span className="text-[13px] text-success">Saved</span> : null}
        {state.error && !state.fieldErrors ? <span role="alert" className="text-[13px] text-danger">{state.error}</span> : null}
      </div>
    </form>
  );
}
