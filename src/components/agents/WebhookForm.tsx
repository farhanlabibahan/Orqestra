"use client";

import { agentText } from "@/lib/agent-text";
import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { createWebhookAction } from "@/app/(app)/agents/integrations/actions";

export function WebhookForm({ verbs, locale = "en" }: { verbs: readonly string[]; locale?: string }) {
  const tr = (text: string, values?: Record<string, string | number>) => agentText(locale, text, values);
  const [result, submit, pending] = useActionState(createWebhookAction, {});
  return (
    <form action={submit} className="space-y-4 rounded-card border border-line p-6">
      <div className="space-y-2">
        <label htmlFor="webhook-url" className="block font-medium">{tr("HTTPS endpoint URL")}</label>
        <input id="webhook-url" name="url" type="url" required maxLength={2_000} className="w-full max-w-md rounded-control border border-line p-2" />
      </div>
      <fieldset className="space-y-2">
        <legend className="mb-2 font-medium">{tr("Events")}</legend>
        <div className="grid max-h-56 gap-2 overflow-y-auto sm:grid-cols-2">
          {verbs.map((verb) => (
            <label key={verb} className="flex items-center gap-2 rounded-control border border-line px-3 py-2 text-sm">
              <input type="checkbox" name="verbs" value={verb} /> {verb}
            </label>
          ))}
        </div>
      </fieldset>
      <Button type="submit" disabled={pending}>{pending ? tr("Creating…") : tr("Create webhook")}</Button>
      {result.error && <p role="alert" className="text-danger">{tr(result.error)}</p>}
      {result.key && <div role="status" className="space-y-1 rounded-control bg-tint p-4">
        <p className="font-medium">{tr("Copy your signing secret now. It is only shown once.")}</p>
        <code className="block break-all">{result.key}</code>
      </div>}
    </form>
  );
}
