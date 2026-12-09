"use client";
import { Send } from "lucide-react";
import { useActionState } from "react";
import { requestLeaveAction, type LeaveState } from "@/app/(app)/leave/actions";
import { useT } from "@/components/i18n/I18nProvider";
import { Button } from "@/components/ui/Button";

const field = "h-11 w-full rounded-control border border-line bg-surface px-3 text-[15px] text-ink outline-none transition-colors duration-fast focus:border-brand";

export function RequestForm({ types }: { types: { id: string; name: string }[] }) {
  const t = useT();
  const [state, action, pending] = useActionState<LeaveState, FormData>(requestLeaveAction as never, {});
  const label = "mb-1.5 block text-[13px] font-medium text-ink";
  return (
    <form action={action} className="grid max-w-[640px] gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label className={label} htmlFor="typeId">{t("leave.type")}</label>
        <select id="typeId" name="typeId" required className={field} defaultValue={types[0]?.id}>{types.map((ty) => <option key={ty.id} value={ty.id}>{ty.name}</option>)}</select>
      </div>
      <div><label className={label} htmlFor="startDate">{t("leave.from")}</label><input id="startDate" name="startDate" type="date" required className={field} /></div>
      <div><label className={label} htmlFor="endDate">{t("leave.to")}</label><input id="endDate" name="endDate" type="date" required className={field} /></div>
      <div className="sm:col-span-2">
        <label className={label} htmlFor="reason">{t("leave.reason")} <span className="font-normal text-muted">{t("leave.reason_hint")}</span></label>
        <textarea id="reason" name="reason" rows={2} maxLength={500} className={`${field} h-auto py-2`} />
      </div>
      {state.error ? <p role="alert" className="text-[13px] text-danger sm:col-span-2">{state.error}</p> : null}
      {state.ok ? <p role="status" className="text-[13px] text-success sm:col-span-2">{t(state.days === 1 ? "leave.sent_one" : "leave.sent_other", { n: state.days ?? 0 })}</p> : null}
      <div className="sm:col-span-2"><Button type="submit" disabled={pending} leading={<Send size={16} aria-hidden />}>{pending ? t("leave.sending") : t("leave.submit")}</Button></div>
    </form>
  );
}
