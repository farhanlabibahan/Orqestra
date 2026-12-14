"use client";

import { useActionState, useState, useSyncExternalStore } from "react";
import { mergeDepartmentsAction } from "./actions";

const field = "h-11 w-full border border-line bg-surface px-3 text-[15px] text-ink focus-visible:outline-brand";
type Option = { id: string; name: string; _count: { employees: number } };
const subscribe = () => () => {};
const clientReady = () => true;
const serverReady = () => false;

export function MergeDepartmentsForm({ departments }: { departments: Option[] }) {
  const ready = useSyncExternalStore(subscribe, clientReady, serverReady);
  const [sourceId, setSourceId] = useState("");
  const [targetId, setTargetId] = useState("");
  const source = departments.find((department) => department.id === sourceId);
  const target = departments.find((department) => department.id === targetId);
  const [confirmation, setConfirmation] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [state, action, pending] = useActionState(mergeDepartmentsAction, {});
  const resetReview = () => { setConfirmation(""); setAcknowledged(false); };
  if (departments.length < 2) return <p className="text-sm text-muted">At least two active departments are needed.</p>;
  return <form action={action} className="max-w-2xl space-y-4">
    <fieldset disabled={!ready || pending} className="grid gap-4 sm:grid-cols-2">
      <label className="grid gap-1.5 text-sm">Source department<select aria-label="Source department" name="sourceId" required className={field} value={sourceId} onChange={(event) => { setSourceId(event.target.value); setTargetId(""); resetReview(); }}><option value="">Choose source</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
      <label className="grid gap-1.5 text-sm">Destination department<select aria-label="Destination department" name="targetId" required className={field} value={targetId} onChange={(event) => { setTargetId(event.target.value); resetReview(); }}><option value="">Choose destination</option>{departments.filter((department) => department.id !== sourceId).map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
    </fieldset>
    {source && target ? <div key={`${source.id}-${target.id}`} className="space-y-4 border border-line p-4">
      <h3 className="font-semibold">{source.name} → {target.name}</h3>
      <p className="text-sm">Move {source._count.employees} employee records and all jobs assigned to {source.name}. Keep the source department in merger history; it will no longer be selectable. This cannot be undone here.</p>
      <input type="hidden" name="expectedTargetName" value={target.name} />
      <label className="grid gap-1.5 text-sm">Type {source.name} to confirm<input name="confirmation" required autoComplete="off" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className={field} /></label>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="acknowledged" value="yes" required checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} className="mt-1" />I have reviewed the source and destination departments.</label>
      <button type="submit" disabled={pending || confirmation !== source.name || !acknowledged} className="h-11 bg-action px-4 text-on-action hover:bg-action-hover disabled:bg-chip disabled:text-muted">{pending ? "Merging…" : "Confirm merger"}</button>
    </div> : null}
    {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
    {state.success && <p role="status" className="text-sm text-success">{state.success}</p>}
  </form>;
}
