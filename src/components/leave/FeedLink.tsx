"use client";
import { CalendarPlus, Check, Copy } from "lucide-react";
import { useState, useTransition } from "react";
import { createFeedLinkAction } from "@/app/(app)/leave/feed-actions";
import { useT } from "@/components/i18n/I18nProvider";
import { Button } from "@/components/ui/Button";

/** Makes a private calendar link for leave and interviews. Making a new one switches the old one off. */
export function FeedLink({ existing }: { existing: boolean }) {
  const t = useT();
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" disabled={pending} leading={<CalendarPlus size={16} aria-hidden />} onClick={() => start(async () => setLink((await createFeedLinkAction()).link))}>
          {existing || link ? t("leave.feed_new") : t("leave.feed_add")}
        </Button>
        {existing && !link ? <span className="text-[13px] text-muted">{t("leave.feed_exists")}</span> : null}
      </div>
      {link ? (
        <div className="flex items-center gap-2">
          <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} aria-label={t("leave.feed_aria")} className="h-10 min-w-0 flex-1 rounded-control border border-line bg-surface px-3 font-mono text-[13px]" />
          <button type="button" onClick={async () => { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500); }} className="inline-flex h-10 items-center gap-1.5 rounded-control border border-line px-3 text-[14px] hover:bg-tint">
            {copied ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}{copied ? t("leave.copied") : t("leave.copy")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
