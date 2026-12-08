"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { inputCls, labelCls, textareaCls } from "./fields";

type Notice = { version: string; body: string };

export function ApplicationForm({ jobId, notice }: { jobId: string; notice: { en: Notice | null; bn: Notice | null } }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [lang, setLang] = useState<"en" | "bn">("en");
  const shown = notice[lang] ?? notice.en;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    const fd = new FormData(e.currentTarget);
    const file = fd.get("resume");
    if (file instanceof File && file.size > 5 * 1024 * 1024) return setError("The file is larger than 5 MB. Attach a smaller file.");
    setBusy(true);
    try {
      const res = await fetch("/api/applications", { method: "POST", body: fd });
      const data = (await res.json().catch(() => null)) as { ok: boolean; error?: string; applicationId?: string; message?: string; duplicate?: boolean } | null;
      if (!data || !data.ok) return setError(data?.error ?? "We could not save this application. Please try again.");
      if (data.message) setInfo(data.message);
      formRef.current?.reset();
      router.push(`/hiring/applications/${data.applicationId}`);
    } catch {
      setError("We could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={submit} className="space-y-4" encType="multipart/form-data">
      <input type="hidden" name="jobId" value={jobId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelCls} htmlFor="app-name">Full name</label>
          <input id="app-name" name="name" required maxLength={120} className={inputCls} autoComplete="off" />
        </div>
        <div>
          <label className={labelCls} htmlFor="app-email">Email</label>
          <input id="app-email" name="email" type="email" required maxLength={200} className={inputCls} autoComplete="off" />
        </div>
        <div>
          <label className={labelCls} htmlFor="app-phone">Phone (optional)</label>
          <input id="app-phone" name="phone" type="tel" maxLength={30} className={inputCls} autoComplete="off" />
        </div>
        <div>
          <label className={labelCls} htmlFor="app-resume">Résumé (PDF or DOCX, up to 5 MB)</label>
          <input
            id="app-resume"
            name="resume"
            type="file"
            required
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="block w-full text-[14px] text-ink file:mr-3 file:h-10 file:rounded-control file:border file:border-line file:bg-surface file:px-4 file:text-[14px] file:text-ink"
          />
        </div>
        <div className="sm:col-span-2">
          <label className={labelCls} htmlFor="app-note">Cover note (optional)</label>
          <textarea id="app-note" name="note" rows={3} maxLength={4000} className={textareaCls} />
        </div>
      </div>

      {/* Honeypot: hidden from people and from assistive tech. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="app-website">Website</label>
        <input id="app-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <details className="rounded-control border border-line bg-tint p-3">
        <summary className="cursor-pointer text-[14px] font-medium text-ink">Consent notice (version {shown?.version ?? "n/a"})</summary>
        <div className="mt-2 flex gap-2 text-[13px]">
          <button type="button" className={lang === "en" ? "font-medium text-brand-strong underline" : "text-muted"} onClick={() => setLang("en")}>English</button>
          <button type="button" className={lang === "bn" ? "font-medium text-brand-strong underline" : "text-muted"} onClick={() => setLang("bn")}>বাংলা</button>
        </div>
        <div className="mt-2 max-h-56 overflow-y-auto whitespace-pre-line text-[14px] text-ink">{shown?.body}</div>
      </details>

      <label className="flex items-start gap-2 text-[14px] text-ink">
        <input type="checkbox" name="consent" required className="mt-1" />
        The candidate has read the consent notice and agrees to it.
      </label>

      {error ? <p role="alert" className="text-[14px] text-danger">{error}</p> : null}
      {info ? <p role="status" className="text-[14px] text-warning">{info}</p> : null}

      <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Add application"}</Button>
    </form>
  );
}
