"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { prepareAgentDraft } from "./actions";

export function DraftForm() {
  const [state, action, pending] = useActionState(prepareAgentDraft, {});
  return <form action={action} className="grid max-w-2xl gap-4">
    <label htmlFor="agent-request" className="font-medium text-ink">What should this agent check?</label>
    <textarea id="agent-request" name="request" required minLength={10} maxLength={600} rows={4} className="rounded-control border border-line p-3 text-ink" placeholder="Flag unaccepted handovers five working days before a departure." />
    <p className="text-sm text-muted">Describe the rule and when to check it. Do not include names, passwords, or employee records.</p>
    {state.error ? <p role="alert" className="text-danger">{state.error}</p> : null}
    {state.saved ? <p role="status">Draft saved: {state.saved}. <Link href="/agents" className="text-brand-strong underline">View agents</Link></p> : null}
    <div><Button type="submit" disabled={pending}>{pending ? "Preparing draft…" : "Prepare draft"}</Button></div>
  </form>;
}
