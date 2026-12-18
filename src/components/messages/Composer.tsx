"use client";
import { SendHorizonal } from "lucide-react";
import { useActionState, useEffect, useRef } from "react";
import { sendMessageAction, type SendState } from "@/app/(app)/inbox/message-actions";
import { MESSAGE_MAX } from "@/lib/messaging";

export function Composer({ conversationId, name }: { conversationId: string; name: string }) {
  const [state, action, pending] = useActionState<SendState, FormData>(sendMessageAction.bind(null, conversationId), {});
  const area = useRef<HTMLTextAreaElement>(null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.sent) { form.current?.reset(); area.current?.focus(); } }, [state.sent]);
  return (
    <form ref={form} action={action} className="border-t border-line bg-surface p-3">
      {state.error ? <p role="alert" className="mb-2 text-[13px] text-danger">{state.error}</p> : null}
      <div className="flex items-end gap-2">
        <label htmlFor="msg-body" className="sr-only">Message {name}</label>
        <textarea
          id="msg-body" ref={area} name="body" rows={2} maxLength={MESSAGE_MAX} required placeholder={`Message ${name}`}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); form.current?.requestSubmit(); } }}
          className="min-h-11 flex-1 resize-none rounded-control border border-line bg-surface px-3 py-2 text-[15px] text-ink outline-none focus:border-brand"
        />
        <button type="submit" disabled={pending} aria-label="Send message" className="inline-flex size-11 shrink-0 items-center justify-center rounded-control bg-action text-on-action hover:bg-action-hover disabled:bg-chip disabled:text-muted"><SendHorizonal size={18} aria-hidden /></button>
      </div>
      <p className="mt-1 text-[12px] text-muted">Enter to send, Shift+Enter for a new line.</p>
    </form>
  );
}
