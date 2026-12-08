"use client";
import { useActionState } from "react";
import { setPassword, type SetPasswordState } from "./actions";

const field = "h-12 w-full rounded-control border border-line bg-surface px-4 text-[16px] text-ink outline-none transition-colors duration-fast focus:border-brand";

export function SetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<SetPasswordState, FormData>(setPassword, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="token" value={token} />
      <div>
        <label htmlFor="password" className="mb-1.5 block text-[13px] font-medium text-ink">New password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={12} required className={field} />
        <p className="mt-1.5 text-[13px] text-muted">At least 12 characters.</p>
      </div>
      <div>
        <label htmlFor="confirm" className="mb-1.5 block text-[13px] font-medium text-ink">Confirm password</label>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" required className={field} />
      </div>
      {state.error ? <p role="alert" className="text-[13px] text-danger">{state.error}</p> : null}
      <button type="submit" disabled={pending} className="inline-flex h-12 items-center justify-center rounded-control bg-action text-[15px] font-medium text-on-action hover:bg-action-hover disabled:bg-chip disabled:text-muted">
        {pending ? "Saving" : "Save password"}
      </button>
    </form>
  );
}
