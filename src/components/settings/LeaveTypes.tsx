"use client";
import { useState, useTransition } from "react";
import { updateLeaveTypeAction } from "@/app/(app)/leave/actions";
import { Button } from "@/components/ui/Button";

export function LeaveTypes({ types }: { types: { id: string; name: string; annualDays: number }[] }) {
  return (
    <div className="max-w-[640px]">
      <ul className="divide-y divide-line">{types.map((t) => <Row key={t.id} t={t} />)}</ul>
      <p className="mt-4 text-[13px] text-muted">These are starting values, not legal advice. Check them against the Labour Act and your contracts. 0 means no limit.</p>
    </div>
  );
}

function Row({ t }: { t: { id: string; name: string; annualDays: number } }) {
  const [v, setV] = useState(String(t.annualDays));
  const [msg, setMsg] = useState<{ ok?: boolean; error?: string }>({});
  const [pending, start] = useTransition();
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <span className="text-ink">{t.name}</span>
      <span className="flex items-center gap-2">
        <input type="number" min={0} max={365} value={v} onChange={(e) => { setV(e.target.value); setMsg({}); }} aria-label={`${t.name} days per year`} className="h-10 w-24 rounded-control border border-line bg-surface px-3 text-[15px] tabular-nums outline-none focus:border-brand" />
        <span className="text-[13px] text-muted">days a year</span>
        <Button variant="secondary" disabled={pending || v === String(t.annualDays)} onClick={() => start(async () => setMsg(await updateLeaveTypeAction(t.id, Number(v))))}>Save</Button>
        {msg.ok ? <span className="text-[13px] text-success">Saved</span> : null}
        {msg.error ? <span role="alert" className="text-[13px] text-danger">{msg.error}</span> : null}
      </span>
    </li>
  );
}
