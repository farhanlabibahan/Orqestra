"use client";

import { agentText } from "@/lib/agent-text";
import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { createApiKeyAction } from "@/app/(app)/agents/integrations/actions";

export function ApiKeyForm({ scopes, locale = "en" }: { scopes: readonly string[]; locale?: string }) {
  const tr = (text: string, values?: Record<string, string | number>) => agentText(locale, text, values);
  const [result, submit, pending] = useActionState(createApiKeyAction, {});
  return (
    <form action={submit} className="space-y-4 rounded-card border border-line p-6">
      <div className="space-y-2">
        <label htmlFor="api-key-name" className="block font-medium">{tr("Key name")}</label>
        <input id="api-key-name" name="name" required maxLength={100} className="w-full max-w-md rounded-control border border-line p-2" />
      </div>
      <fieldset className="space-y-2">
        <legend className="mb-2 font-medium">{tr("Scopes")}</legend>
        <div className="flex flex-wrap gap-3">
          {scopes.map((scope) => (
            <label key={scope} className="flex items-center gap-2 rounded-control border border-line px-3 py-2 text-sm">
              <input type="checkbox" name="scopes" value={scope} /> {scope}
            </label>
          ))}
        </div>
      </fieldset>
      <Button type="submit" disabled={pending}>{pending ? tr("Creating…") : tr("Create API key")}</Button>
      {result.error && <p role="alert" className="text-danger">{tr(result.error)}</p>}
      {result.key && <div role="status" className="space-y-1 rounded-control bg-tint p-4">
        <p className="font-medium">{tr("Copy your API key now. It is only shown once.")}</p>
        <code className="block break-all">{result.key}</code>
      </div>}
    </form>
  );
}
