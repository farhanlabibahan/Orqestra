"use client";
// The written interview: the AI's questions on the left, the candidate's answers on the right.
import { Bot, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { answerAction, resumeInterviewAction, startInterviewAction } from "@/app/(public)/jobs/actions";
import { ANSWER_MAX } from "@/lib/ai-interview";

type Turn = { role: "AI" | "CANDIDATE"; text: string };
type Props = { applicationId: string; state: "INVITED" | "IN_PROGRESS" | "COMPLETED"; turns: Turn[]; total: number; answered: number; needsAdvance: boolean };

export function InterviewChat({ applicationId, state, turns, total, answered, needsAdvance }: Props) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<{ text: string; at: number } | null>(null); // an answer just sent; hidden once the server confirms it
  const pendingAnswer = pending && pending.at === answered ? pending.text : null;
  const end = useRef<HTMLDivElement>(null);
  const resumed = useRef(false);

  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [turns.length, pendingAnswer, busy]);
  useEffect(() => {
    if (needsAdvance && !resumed.current) { resumed.current = true; start(async () => { await resumeInterviewAction(applicationId); router.refresh(); }); }
  }, [needsAdvance, applicationId, router]);

  const run = (fn: () => Promise<{ error?: string }>, onFail?: () => void) => start(async () => {
    setError(null);
    const r = await fn();
    if (r.error) { setError(r.error); onFail?.(); return; }
    router.refresh();
  });

  const send = () => {
    const text = draft.trim();
    if (!text || busy) return;
    setPending({ text, at: answered }); setDraft("");
    run(() => answerAction(applicationId, text), () => { setDraft(text); setPending(null); });
  };

  if (state === "INVITED" && turns.length === 0) {
    return (
      <div className="border border-line bg-surface/90 p-8">
        <Bot size={30} strokeWidth={1.4} aria-hidden className="text-brand-strong" />
        <h2 className="mt-3 font-display text-[26px] text-ink">Before you begin</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15px] text-ink">
          <li>{total} short questions, one at a time, answered in writing. About {Math.max(10, total * 4)} minutes.</li>
          <li>You can stop and come back. Your answers are saved as you go.</li>
          <li>An AI asks the questions. It does not score you or decide anything: a person reads your answers.</li>
          <li>Give real examples from your own work. No tricks, no time pressure.</li>
        </ul>
        {error ? <p role="alert" className="mt-4 text-[14px] text-danger">{error}</p> : null}
        <button type="button" disabled={busy} onClick={() => run(() => startInterviewAction(applicationId))} className="mt-6 inline-flex h-12 items-center bg-action px-7 text-[16px] font-medium text-on-action hover:bg-action-hover disabled:bg-chip disabled:text-muted">{busy ? "Starting…" : "Start interview"}</button>
      </div>
    );
  }

  const shown = pendingAnswer ? [...turns, { role: "CANDIDATE" as const, text: pendingAnswer }] : turns;
  const waiting = state === "IN_PROGRESS" && (busy || pendingAnswer !== null || needsAdvance);
  return (
    <div className="flex flex-col border border-line bg-surface/90">
      <div className="border-b border-line px-5 py-3 text-[14px] text-muted" aria-live="polite">
        {state === "COMPLETED" ? "Interview complete" : `Question ${Math.min(answered + 1, total)} of ${total}`}
        <span aria-hidden className="mt-2 block h-1 bg-chip"><span className="block h-full bg-brand-strong transition-[width] duration-base" style={{ width: `${Math.round(((state === "COMPLETED" ? total : answered) / total) * 100)}%` }} /></span>
      </div>
      <ol className="max-h-[56dvh] min-h-[280px] space-y-5 overflow-y-auto px-5 py-6" aria-label="Interview conversation">
        {shown.map((t, i) => t.role === "AI" ? (
          <li key={i} className="flex max-w-[88%] items-start gap-3"><span aria-hidden className="grid size-8 shrink-0 place-items-center bg-action text-on-action"><Bot size={16} /></span><p className="whitespace-pre-wrap break-words border border-line bg-white/70 px-4 py-3 text-[15px] leading-7 text-ink"><span className="sr-only">Interviewer: </span>{t.text}</p></li>
        ) : (
          <li key={i} className="ml-auto max-w-[88%]"><p className="whitespace-pre-wrap break-words bg-tint px-4 py-3 text-[15px] leading-7 text-ink"><span className="sr-only">You: </span>{t.text}</p></li>
        ))}
        {waiting ? <li className="flex items-center gap-3 text-[14px] text-muted" role="status"><span aria-hidden className="grid size-8 shrink-0 place-items-center bg-action/80 text-on-action"><Bot size={16} /></span>{answered + (pendingAnswer ? 1 : 0) >= total ? "Reading your answers…" : "Thinking of the next question…"}</li> : null}
        <div ref={end} />
      </ol>
      {state === "COMPLETED" ? (
        <div className="border-t border-line p-5"><p className="text-[15px] text-ink">Thank you. That was the last question. A person from the team will read your answers.</p></div>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); send(); }} className="border-t border-line p-4">
          <label htmlFor="iv-answer" className="sr-only">Your answer</label>
          <textarea id="iv-answer" value={draft} onChange={(e) => setDraft(e.target.value)} rows={4} maxLength={ANSWER_MAX} disabled={waiting}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(); } }}
            placeholder="Type your answer. Real examples work best." className="w-full resize-y border border-line bg-white/70 px-3 py-2 text-[15px] leading-7 text-ink outline-none focus:border-brand disabled:opacity-60" />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="submit" disabled={waiting || !draft.trim()} className="inline-flex h-11 items-center gap-2 bg-action px-5 text-[15px] font-medium text-on-action hover:bg-action-hover disabled:bg-chip disabled:text-muted"><Send size={16} aria-hidden />Send answer</button>
            <span className="text-[12px] text-muted">Ctrl or ⌘ + Enter to send</span>
            <span className="ml-auto text-[12px] tabular-nums text-muted">{draft.length.toLocaleString("en-US")} / {ANSWER_MAX.toLocaleString("en-US")}</span>
          </div>
          {error ? <p role="alert" className="mt-3 text-[14px] text-danger">{error}</p> : null}
        </form>
      )}
    </div>
  );
}
