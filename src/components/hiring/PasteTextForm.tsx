"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addDocumentTextAction } from "@/app/(app)/hiring/actions";
import { Button } from "@/components/ui/Button";
import { textareaCls } from "./fields";

export function PasteTextForm({ documentId, hasText }: { documentId: string; hasText: boolean }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      className="mt-3 space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          const r = await addDocumentTextAction(documentId, text);
          if (!r.ok) setError(r.error);
          else {
            setText("");
            router.refresh();
          }
        });
      }}
    >
      <label htmlFor={`paste-${documentId}`} className="block text-[14px] font-medium text-ink">
        {hasText ? "Replace the text" : "Paste the résumé text"}
      </label>
      <textarea id={`paste-${documentId}`} rows={8} className={textareaCls} value={text} onChange={(e) => setText(e.target.value)} />
      {error ? <p role="alert" className="text-[14px] text-danger">{error}</p> : null}
      <Button type="submit" variant="secondary" disabled={pending || text.trim().length === 0}>Save text</Button>
    </form>
  );
}
