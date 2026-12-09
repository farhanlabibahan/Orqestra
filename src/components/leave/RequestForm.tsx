"use client";
import { Send } from "lucide-react";
import { useActionState } from "react";
import { requestLeaveAction, type LeaveState } from "@/app/(app)/leave/actions";
import { Button } from "@/components/ui/Button";

const field = "h-11 w-full rounded-control border border-line bg-surface px-3 text-[15px] text-ink outline-none transition-colors duration-fast focus:border-brand";

export function RequestForm({ types }: { types: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<LeaveState, FormData>(requestLeaveAction as never, {});
  const label = "mb-1.5 block text-[13px] font-medium text-ink";
  return (
    <form action={action} className="grid max-w-[640px] gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label className={label} htmlFor="typeId">Type</label>
        <select id="typeId" name="typeId" required className={field} defaultValue={types[0]?.id}>{types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
      </div>
      <div><label className={label} htmlFor="startDate">From</label><input id="startDate" name="startDate" type="date" required className={field} /></div>
      <div><label className={label} htmlFor="endDate">To</label><input id="endDate" name="endDate" type="date" required className={field} /></div>
      <div className="sm:col-span-2">
        <label className={label} htmlFor="reason">Reason <span className="font-normal text-muted">(only you and your manager see this)</span></label>
        <textarea id="reason" name="reason" rows={2} maxLength={500} className={`${field} h-auto py-2`} />
      </div>
      {state.error ? <p role="alert" className="text-[13px] text-danger sm:col-span-2">{state.error}</p> : null}
      {state.ok ? <p role="status" className="text-[13px] text-success sm:col-span-2">Sent to your manager ({state.days} working day{state.days === 1 ? "" : "s"}).</p> : null}
      <div className="sm:col-span-2"><Button type="submit" disabled={pending} leading={<Send size={16} aria-hidden />}>{pending ? "Sending" : "Request leave"}</Button></div>
    </form>
  );
}
