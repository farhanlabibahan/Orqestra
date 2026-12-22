"use client";
// The AI interview room. The interviewer asks one question at a time; the candidate answers by voice or by typing.
// Voice runs on the candidate's own device: Piper reads each question aloud, Whisper turns the spoken answer into text,
// which they can fix before sending. Only the text is sent to the server.
import { ArrowRight, Check, Clock, Keyboard, ListChecks, Lock, Mic, RotateCcw, Save, Send, Square, Volume2, VolumeX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { answerAction, resumeInterviewAction, startInterviewAction } from "@/app/(public)/jobs/actions";
import { ANSWER_MAX } from "@/lib/ai-interview";
import { onVoiceProgress, prepareVoice, speak, startRecording, stopSpeech, transcribe, type Recording } from "@/lib/voice/client";

type Turn = { role: "AI" | "CANDIDATE"; text: string };
type Props = { applicationId: string; state: "INVITED" | "IN_PROGRESS" | "COMPLETED"; turns: Turn[]; total: number; answered: number; needsAdvance: boolean };
type Phase = "idle" | "preparing" | "speaking" | "recording" | "transcribing";

/** The living orb: it breathes when idle, pulses while the interviewer speaks, swells with the candidate's voice, and spins while thinking. */
function Orb({ state, level = 0, size = 200 }: { state: "idle" | "speaking" | "listening" | "thinking"; level?: number; size?: number }) {
  return (
    <div className="ivx-orb" data-state={state} aria-hidden style={{ "--size": `${size}px`, "--level": level } as React.CSSProperties}>
      <i className="ivx-orb__halo" /><span className="ivx-orb__ring" /><span className="ivx-orb__ring" /><span className="ivx-orb__ring" /><div className="ivx-orb__core" />
    </div>
  );
}

export function InterviewRoom({ applicationId, state, turns, total, answered, needsAdvance }: Props) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [voice, setVoice] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [level, setLevel] = useState(0);
  const [prep, setPrep] = useState({ whisper: 0, piper: 0 });
  const [pending, setPending] = useState<{ text: string; at: number } | null>(null);
  const recording = useRef<Recording | null>(null);
  const spoken = useRef(-1);
  const resumed = useRef(false);
  const pendingAnswer = pending && pending.at === answered ? pending.text : null;

  useEffect(() => onVoiceProgress((stage, pct) => setPrep((p) => ({ ...p, [stage]: pct }))), []);
  useEffect(() => () => { stopSpeech(); recording.current?.cancel(); }, []);
  useEffect(() => {
    if (needsAdvance && !resumed.current) { resumed.current = true; start(async () => { await resumeInterviewAction(applicationId); router.refresh(); }); }
  }, [needsAdvance, applicationId, router]);

  const lastAi = [...turns].reverse().find((t) => t.role === "AI");
  const aiIndex = turns.filter((t) => t.role === "AI").length;
  const waiting = state === "IN_PROGRESS" && (busy || pendingAnswer !== null || needsAdvance);

  const say = useCallback(async (text: string) => {
    setPhase("speaking");
    await speak(text);
    setPhase((p) => (p === "speaking" ? "idle" : p));
  }, []);

  // Read each new question aloud once.
  useEffect(() => {
    if (voice && state === "IN_PROGRESS" && lastAi && !waiting && spoken.current !== aiIndex) { spoken.current = aiIndex; void say(lastAi.text); }
  }, [voice, state, lastAi, aiIndex, waiting, say]);

  async function enableVoice(): Promise<boolean> {
    if (voice) return true;
    setError(null); setPhase("preparing");
    try {
      await Promise.all([prepareVoice("piper"), prepareVoice("whisper")]);
      setVoice(true); setPhase("idle"); return true;
    } catch {
      setPhase("idle"); setError("Voice could not start on this device. You can still type your answers."); return false;
    }
  }

  const run = (fn: () => Promise<{ error?: string }>, onFail?: () => void) => start(async () => {
    setError(null);
    const r = await fn();
    if (r.error) { setError(r.error); onFail?.(); return; }
    router.refresh();
  });

  const send = () => {
    const text = draft.trim();
    if (!text || busy) return;
    stopSpeech(); setPending({ text, at: answered }); setDraft("");
    run(() => answerAction(applicationId, text), () => { setDraft(text); setPending(null); });
  };

  async function toggleMic() {
    if (phase === "recording") {
      setPhase("transcribing");
      try {
        const blob = await recording.current!.stop(); recording.current = null;
        const text = await transcribe(blob);
        if (text) setDraft((d) => (d.trim() ? `${d.trim()} ${text}` : text).slice(0, ANSWER_MAX));
        else setError("We did not hear anything. Try again, a little closer to the microphone.");
      } catch { setError("We could not turn that into text. Try again, or type your answer."); }
      setPhase("idle"); return;
    }
    if (phase !== "idle" && phase !== "speaking") return;
    setError(null); stopSpeech();
    if (!(await enableVoice())) return;
    try { recording.current = await startRecording(setLevel); setPhase("recording"); }
    catch { setPhase("idle"); setError("The microphone is blocked. Allow it in your browser's address bar, or type your answer."); }
  }

  const muteToggle = () => { if (voice && phase === "speaking") { stopSpeech(); setPhase("idle"); } else if (voice) { setVoice(false); stopSpeech(); setPhase("idle"); } else void enableVoice(); };

  // ---------- Before the interview ----------
  if (state === "INVITED" && turns.length === 0) {
    const begin = (withVoice: boolean) => async () => { if (withVoice && !(await enableVoice())) return; run(() => startInterviewAction(applicationId)); };
    const downloading = phase === "preparing";
    return (
      <div className="space-y-5">
        <section className="ivx-stage px-6 pb-28 pt-10 text-center md:px-12 md:pt-14">
          <span className="ivx-pill"><i className="ivx-dot" />AI interview · ready when you are</span>
          <div className="my-9"><Orb state="idle" size={176} /></div>
          <h2 className="mx-auto max-w-2xl font-display text-[40px] leading-[46px] md:text-[56px] md:leading-[62px]">Your interview is ready</h2>
          <p className="mx-auto mt-4 max-w-xl text-[17px] leading-7 text-white/70">An AI asks the questions, one at a time. It does not score you or decide anything. A person reads your answers. Real examples from your own work are best.</p>
          <ul className="mt-8 flex flex-wrap justify-center gap-2.5">
            <li className="ivx-chip"><ListChecks size={16} aria-hidden />{total} short questions</li>
            <li className="ivx-chip"><Clock size={16} aria-hidden />About {Math.max(10, total * 4)} minutes</li>
            <li className="ivx-chip"><Save size={16} aria-hidden />Saved as you go</li>
          </ul>
        </section>

        <section aria-label="How do you want to answer?" className="relative z-10 -mt-24 grid gap-4 px-2 md:grid-cols-2 md:px-8">
          <button type="button" data-no-swap disabled={busy || downloading} onClick={begin(true)} className="ivx-mode ivx-mode--voice group">
            <span className="ivx-ico"><Mic size={24} aria-hidden /></span>
            <span className="relative flex flex-1 flex-col gap-1.5">
              <span className="font-display text-[26px] leading-8">{downloading ? "Getting the voice ready…" : "Talk it through"}</span>
              <span className="text-[15px] leading-6 text-white/75">{downloading ? `Whisper ${prep.whisper}% · Piper ${prep.piper}%` : "The interviewer speaks each question and listens to your answer. A one-time download of about 150 MB; it stays on your device."}</span>
            </span>
            <ArrowRight size={22} aria-hidden className="relative mt-1 shrink-0 text-white/60 transition-transform duration-200 group-hover:translate-x-1" />
          </button>
          <button type="button" data-no-swap disabled={busy || downloading} onClick={begin(false)} className="ivx-mode ivx-mode--type group">
            <span className="ivx-ico"><Keyboard size={24} aria-hidden /></span>
            <span className="flex flex-1 flex-col gap-1.5">
              <span className="font-display text-[26px] leading-8">Type my answers</span>
              <span className="text-[15px] leading-6 text-muted">Nothing to download. You can turn voice on later.</span>
            </span>
            <ArrowRight size={22} aria-hidden className="mt-1 shrink-0 text-muted transition-transform duration-200 group-hover:translate-x-1" />
          </button>
        </section>
        {error ? <p role="alert" className="px-2 text-center text-[14px] text-danger md:px-8">{error}</p> : null}
        <p className="flex items-start justify-center gap-2 px-4 pt-1 text-center text-[13px] leading-5 text-muted"><Lock size={14} aria-hidden className="mt-0.5 shrink-0" />Voice is handled in your browser by Whisper (listening) and Piper (speaking). Your recording is never uploaded; only the text you send is.</p>
      </div>
    );
  }

  // ---------- In the room ----------
  const finished = state === "COMPLETED";
  const done = finished ? total : answered;
  const orb = finished ? "idle" : waiting ? "thinking" : phase === "recording" ? "listening" : phase === "speaking" ? "speaking" : phase === "transcribing" ? "thinking" : "idle";
  const status = finished ? "Interview complete"
    : phase === "preparing" ? `Getting the voice ready · Whisper ${prep.whisper}% · Piper ${prep.piper}%`
    : waiting ? (answered + (pendingAnswer ? 1 : 0) >= total ? "Wrapping up…" : "Thinking of the next question…")
    : phase === "recording" ? "Listening. Press stop when you are done."
    : phase === "transcribing" ? "Writing down what you said…"
    : phase === "speaking" ? "Speaking…" : "Your turn";
  const history = pendingAnswer ? [...turns, { role: "CANDIDATE" as const, text: pendingAnswer }] : turns;
  const position = `Question ${Math.min(done + 1, total)} of ${total}`;

  return (
    <div className="space-y-5">
      <section aria-label="Interviewer" className="ivx-stage px-5 pb-8 pt-5 md:px-10 md:pb-10">
        <div className="flex items-center justify-between gap-3">
          <span className="ivx-pill"><i className="ivx-dot" style={finished ? { animation: "none", background: "#b9a4ff" } : undefined} />{finished ? "Completed" : "Live interview"}</span>
          {!finished ? (
            <button type="button" data-no-swap onClick={muteToggle} aria-pressed={voice} className="ivx-ghost">
              {voice ? <><Volume2 size={16} aria-hidden />Voice on</> : <><VolumeX size={16} aria-hidden />Voice off</>}
            </button>
          ) : null}
        </div>

        <div className="mt-5"><Orb state={orb} level={level} size={196} /></div>
        <p role="status" aria-live="polite" className="mt-10 min-h-6 text-center text-[14px] font-medium tracking-wide text-white/85">{status}</p>

        {finished ? (
          <div className="ivx-caption mx-auto mt-4 max-w-2xl pb-2 text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-white/10 text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.18)]"><Check size={26} aria-hidden /></span>
            <h2 className="mt-5 font-display text-[40px] leading-[46px]">Thank you</h2>
            <p className="mt-3 text-[18px] leading-7 text-white/75">That was the last question. A person from the team will read your answers and be in touch.</p>
          </div>
        ) : (
          <div aria-live="polite" className="mx-auto mt-5 min-h-[9.5rem] max-w-3xl text-center">
            {lastAi && !waiting ? (
              <div key={aiIndex} className="ivx-caption">
                <p className="text-[13px] font-medium uppercase tracking-[.14em] text-white/55">{position}</p>
                <p className="mt-3 font-display text-[28px] leading-[36px] md:text-[40px] md:leading-[50px]">{lastAi.text}</p>
                {voice ? <button type="button" data-no-swap onClick={() => void say(lastAi.text)} className="ivx-ghost mt-5"><RotateCcw size={14} aria-hidden />Hear it again</button> : null}
              </div>
            ) : (
              <div className="ivx-skel" aria-hidden><i style={{ width: "86%" }} /><i style={{ width: "64%" }} /><i style={{ width: "38%" }} /></div>
            )}
          </div>
        )}

        <div className="mx-auto mt-7 max-w-3xl">
          <div role="progressbar" aria-label={finished ? `All ${total} answered` : position} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} className="ivx-seg">
            {Array.from({ length: total }, (_, i) => <i key={i} data-done={i < done} data-current={i === done && !finished} />)}
          </div>
          <p className="mt-2.5 text-center text-[13px] text-white/60">{finished ? `All ${total} answered` : `${done} of ${total} answered`}</p>
        </div>
      </section>

      {!finished ? (
        <form onSubmit={(e) => { e.preventDefault(); send(); }} className="ivx-composer">
          <label htmlFor="iv-answer" className="sr-only">Your answer</label>
          <textarea id="iv-answer" value={draft} onChange={(e) => setDraft(e.target.value)} rows={5} maxLength={ANSWER_MAX} disabled={waiting}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(); } }}
            placeholder={voice ? "Press the microphone and speak, or type here. You can fix the text before you send it." : "Type your answer. Real examples work best."} />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="button" data-no-swap data-recording={phase === "recording"} onClick={() => void toggleMic()} disabled={waiting || phase === "transcribing" || phase === "preparing"} aria-label={phase === "recording" ? "Stop recording" : "Answer by voice"} className="ivx-micbtn">
              {phase === "recording" ? <><Square size={16} aria-hidden fill="currentColor" />Stop</> : phase === "transcribing" || phase === "preparing" ? <><span className="spinner" aria-hidden />{phase === "preparing" ? "Getting ready" : "Writing it down"}</> : <><Mic size={18} aria-hidden />Answer by voice</>}
            </button>
            {phase === "recording" ? <span aria-hidden className="ivx-bars">{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ height: `${6 + Math.round(level * (10 + ((i * 7) % 18)))}px` }} />)}</span> : null}
            <button type="submit" data-no-swap disabled={waiting || !draft.trim() || phase === "recording"} className="ivx-send ml-auto"><Send size={16} aria-hidden />Send answer</button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 px-1 text-[12px] text-muted"><span>Ctrl or ⌘ + Enter to send</span><span className="ml-auto tabular-nums">{draft.length.toLocaleString("en-US")} / {ANSWER_MAX.toLocaleString("en-US")}</span></div>
          {error ? <p role="alert" className="mt-3 px-1 text-[14px] text-danger">{error}</p> : null}
        </form>
      ) : null}

      {history.length > 0 ? (
        <details className="rounded-[24px] border border-line bg-white" open={finished}>
          <summary className="cursor-pointer px-6 py-4 text-[15px] font-medium text-ink">Conversation so far</summary>
          <ol className="space-y-4 border-t border-line px-6 py-6" aria-label="Interview conversation">
            {history.map((t, i) => t.role === "AI"
              ? <li key={i} className="max-w-[88%]"><p className="mb-1 pl-1 text-[12px] text-muted">Interviewer</p><p className="ivx-bubble-ai whitespace-pre-wrap break-words px-5 py-3.5 text-[15px] leading-7 text-ink">{t.text}</p></li>
              : <li key={i} className="ml-auto max-w-[88%]"><p className="mb-1 pr-1 text-right text-[12px] text-muted">You</p><p className="ivx-bubble-me whitespace-pre-wrap break-words px-5 py-3.5 text-[15px] leading-7">{t.text}</p></li>)}
          </ol>
        </details>
      ) : null}
    </div>
  );
}
