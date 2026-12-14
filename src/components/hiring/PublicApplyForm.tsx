"use client";
// Public application form (M13, FR-M13-02). Owner: Person C. Posts to /api/careers/apply, which runs the
// same intake as the admin form. The consent notice sits above the checkbox; text follows the page language.
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { tc } from "@/lib/careers-text";
import type { Locale } from "@/lib/i18n";
import { inputCls, labelCls, textareaCls } from "./fields";

const MAX_BYTES = 5 * 1024 * 1024;

export function PublicApplyForm({ jobId, lang, org, notice }: { jobId: string; lang: Locale; org: string; notice: { version: string; body: string } }) {
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const file = fd.get("resume");
    if (file instanceof File && file.size > MAX_BYTES) return setError(tc("careers.err.tooBig", lang));
    setBusy(true);
    try {
      const res = await fetch(`/api/careers/apply?lang=${lang}`, { method: "POST", body: fd });
      const data = (await res.json().catch(() => null)) as { ok: boolean; error?: string; message?: string } | null;
      if (!data || !data.ok) return setError(data?.error ?? tc("careers.err.generic", lang));
      setDone(data.message ?? tc("careers.thanks", lang));
    } catch {
      setError(tc("careers.err.network", lang));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <p role="status" className="rounded-control border border-line bg-tint p-4 text-[15px] text-ink">
        {done}
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4" encType="multipart/form-data">
      <input type="hidden" name="jobId" value={jobId} />
      <input type="hidden" name="lang" value={lang} />
      <div>
        <label className={labelCls} htmlFor="c-name">{tc("careers.field.name", lang)}</label>
        <input id="c-name" name="name" required maxLength={120} className={inputCls} autoComplete="name" />
      </div>
      <div>
        <label className={labelCls} htmlFor="c-email">{tc("careers.field.email", lang)}</label>
        <input id="c-email" name="email" type="email" required maxLength={200} className={inputCls} autoComplete="email" />
      </div>
      <div>
        <label className={labelCls} htmlFor="c-phone">{tc("careers.field.phone", lang)}</label>
        <input id="c-phone" name="phone" type="tel" maxLength={30} className={inputCls} autoComplete="tel" />
      </div>
      <div>
        <label className={labelCls} htmlFor="c-resume">{tc("careers.field.resume", lang)}</label>
        <input
          id="c-resume"
          name="resume"
          type="file"
          required
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="block w-full text-[14px] text-ink file:mr-3 file:h-10 file:rounded-control file:border file:border-line file:bg-surface file:px-4 file:text-[14px] file:text-ink"
        />
      </div>
      <div>
        <label className={labelCls} htmlFor="c-note">{tc("careers.field.note", lang)}</label>
        <textarea id="c-note" name="note" rows={4} maxLength={4000} className={textareaCls} />
      </div>

      {/* Honeypot: hidden from people and from assistive tech. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="c-website">Website</label>
        <input id="c-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <section aria-labelledby="c-notice-h" className="rounded-control border border-line bg-tint p-3">
        <h3 id="c-notice-h" className="text-[14px] font-medium text-ink">{tc("careers.notice", lang, { version: notice.version })}</h3>
        <div tabIndex={0} aria-labelledby="c-notice-h" className="mt-2 max-h-56 overflow-y-auto whitespace-pre-line text-[14px] leading-6 text-ink">
          {notice.body}
        </div>
      </section>

      <label className="flex items-start gap-2 text-[14px] text-ink">
        <input type="checkbox" name="consent" required className="mt-1" />
        {tc("careers.consent", lang, { org })}
      </label>

      {error ? <p role="alert" className="text-[14px] text-danger">{error}</p> : null}

      <Button type="submit" disabled={busy}>{busy ? tc("careers.sending", lang) : tc("careers.submit", lang)}</Button>
    </form>
  );
}
