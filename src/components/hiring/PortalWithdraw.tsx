"use client";
// Withdraw with a confirmation dialog (FR-M16-03). Owner: Person C.
import { useRef, useState, useTransition } from "react";
import { withdrawAction } from "@/app/portal/[token]/actions";
import { Button } from "@/components/ui/Button";

type Text = { open: string; title: string; body: string; yes: string; busy: string; keep: string; error: string };

export function PortalWithdraw({ token, text }: { token: string; text: Text }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <button type="button" className="h-10 rounded-control border border-line px-4 text-[15px] text-ink hover:bg-tint" onClick={() => ref.current?.showModal()}>
        {text.open}
      </button>
      <dialog ref={ref} aria-labelledby="wd-title" className="m-auto w-[min(92vw,440px)] rounded-card border border-line bg-surface p-6 text-ink backdrop:bg-ink/40">
        <h2 id="wd-title" className="text-[18px] font-semibold">{text.title}</h2>
        <p className="mt-2 text-[15px] leading-6">
          {text.body}
        </p>
        {error ? <p role="alert" className="mt-3 text-[14px] text-danger">{error}</p> : null}
        <div className="mt-5 flex flex-wrap gap-3">
          <Button
            type="button"
            disabled={pending}
            onClick={() =>
              start(async () => {
                setError(null);
                const r = await withdrawAction(token);
                if (!r.ok) return setError(text.error);
                ref.current?.close();
              })
            }
          >
            {pending ? text.busy : text.yes}
          </Button>
          <button type="button" className="h-10 px-2 text-[15px] text-muted underline" onClick={() => ref.current?.close()}>{text.keep}</button>
        </div>
      </dialog>
    </>
  );
}
