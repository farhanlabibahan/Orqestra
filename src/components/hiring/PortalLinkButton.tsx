"use client";
// Makes a fresh 7-day portal link for the candidate (M16). Owner: Person C.
import { useState, useTransition } from "react";
import { portalLinkAction } from "@/app/(app)/hiring/actions";

export function PortalLinkButton({ applicationId }: { applicationId: string }) {
  const [link, setLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending}
        className="h-9 rounded-control border border-line px-3 text-[14px] text-ink hover:bg-tint"
        onClick={() =>
          start(async () => {
            setError(null);
            const r = await portalLinkAction(applicationId);
            if (!r.ok) return setError(r.error);
            setLink(r.link);
            await navigator.clipboard?.writeText(r.link).catch(() => {});
          })
        }
      >
        {pending ? "Making link..." : "Get candidate portal link"}
      </button>
      {link ? (
        <p role="status" className="text-[13px] text-ink">
          Copied. Works for 7 days: <code className="break-all font-mono text-[12px]">{link}</code>
        </p>
      ) : null}
      {error ? <p role="alert" className="text-[13px] text-danger">{error}</p> : null}
    </div>
  );
}
