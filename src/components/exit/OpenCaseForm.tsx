"use client";
import { UserMinus } from "lucide-react";
import { useActionState } from "react";
import { openExitCaseAction, type ExitFormState } from "@/app/(app)/exit/actions";
import { useT } from "@/components/i18n/I18nProvider";
import { REASONS } from "@/lib/exit-rules";

const field = "h-11 w-full rounded-control border border-line bg-surface px-3 text-[15px] text-ink outline-none transition-colors duration-fast focus:border-brand";
const label = "mb-1.5 block text-[13px] font-medium text-ink";

export function OpenCaseForm({ people }: { people: { id: string; label: string }[] }) {
  const t = useT();
  const [state, action, pending] = useActionState<ExitFormState, FormData>(openExitCaseAction, {});
  return (
    <form action={action} className="grid max-w-[640px] gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label className={label} htmlFor="employeeId">{t("exit.employee")}</label>
        <select id="employeeId" name="employeeId" required defaultValue="" className={field}>
          <option value="" disabled>{t("exit.choose_person")}</option>
          {people.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
      </div>
      <div>
        <label className={label} htmlFor="lastWorkingDay">{t("exit.col_lwd")}</label>
        <input id="lastWorkingDay" name="lastWorkingDay" type="date" required className={field} />
      </div>
      <div>
        <label className={label} htmlFor="reasonCode">{t("exit.col_reason")}</label>
        <select id="reasonCode" name="reasonCode" required defaultValue="resignation" className={field}>
          {REASONS.map((r) => <option key={r.code} value={r.code}>{t(`exit.reason_${r.code}`)}</option>)}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label className={label} htmlFor="responsibilities">{t("exit.responsibilities")}</label>
        <textarea id="responsibilities" name="responsibilities" rows={5} className="w-full rounded-control border border-line bg-surface px-3 py-2 text-[15px] text-ink outline-none focus:border-brand" />
      </div>
      {state.error ? <p role="alert" className="text-[13px] text-danger sm:col-span-2">{state.error}</p> : null}
      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className="inline-flex h-11 items-center gap-2 rounded-control bg-action px-5 text-[15px] font-medium text-on-action hover:bg-action-hover disabled:bg-chip disabled:text-muted">
          <UserMinus size={16} aria-hidden />{pending ? t("exit.opening") : t("exit.open_case")}
        </button>
      </div>
    </form>
  );
}
