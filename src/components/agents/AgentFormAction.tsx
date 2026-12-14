"use client";

import { agentText } from "@/lib/agent-text";
import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import type { AgentActionState } from "@/app/(app)/agents/actions";

export function AgentFormAction({
  action, label, pendingLabel, variant = "secondary", disabled = false, describedBy, children, locale = "en",
}: {
  action: (state: AgentActionState, form: FormData) => Promise<AgentActionState>;
  label: string;
  pendingLabel: string;
  variant?: "primary" | "secondary" | "destructive";
  disabled?: boolean;
  describedBy?: string;
  children?: React.ReactNode;
  locale?: string;
}) {
  const [state, submit, pending] = useActionState(action, {});
  return (
    <form action={submit} className="space-y-2">
      {children}
      <Button type="submit" variant={variant} disabled={disabled || pending} aria-describedby={describedBy}>
        {pending ? pendingLabel : label}
      </Button>
      {state.error && <p className="text-sm text-danger" role="alert">{agentText(locale, state.error)}</p>}
    </form>
  );
}
