"use client";
import { useActionState } from "react";
import { requestPasswordReset, type ForgotState } from "./actions";

const field = "h-12 w-full rounded-control border border-line bg-surface px-4 text-[16px] text-ink outline-none focus:border-brand aria-[invalid=true]:border-danger";

export function ForgotForm({ ownerEntrance }: { ownerEntrance: boolean }) {
  const [state, action, pending] = useActionState<ForgotState, FormData>(requestPasswordReset, {});
  if (state.sent) return <p role="status" className="text-[15px] text-ink">If an active account uses that email, a reset link is on its way. Check your company inbox.</p>;
  if (state.noMail) return (
    <div role="status" className="space-y-3 text-[15px] text-ink">
      <p>This installation has no mail server, so reset links cannot be emailed.</p>
      <p>Ask your Super Admin to open your record under <strong>Employees</strong> and choose <strong>Send password reset</strong>. They will get a one-time link to give you.</p>
      {ownerEntrance ? <p>Super Admin with no other admin: on the computer that runs Orqestra, run <code className="font-mono text-[13px]">npm run reset-password -- you@company.com</code> and open the link it prints.</p> : null}
    </div>
  );
  return (
    <form action={action} className="flex flex-col gap-4">
      <div>
        <label htmlFor="email" className="mb-1.5 block text-[13px] font-medium text-ink">Email</label>
        <input id="email" name="email" type="email" autoComplete="username" required autoFocus aria-invalid={Boolean(state.error)} className={field} />
      </div>
      {state.error ? <p role="alert" className="text-[13px] text-danger">{state.error}</p> : null}
      <button type="submit" disabled={pending} className="inline-flex h-12 items-center justify-center rounded-control bg-action text-[15px] font-medium text-on-action hover:bg-action-hover disabled:bg-chip disabled:text-muted">
        {pending ? "Sending…" : "Send reset link"}
      </button>
    </form>
  );
}
