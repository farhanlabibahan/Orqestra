// Consent notice (FR-M9-11). The version constant must match `version:` in both notice files;
// a test enforces it. ConsentRecord.noticeVersion stores this value.
import { readFile } from "node:fs/promises";
import path from "node:path";

export const CONSENT_NOTICE_VERSION = "2026-12-v1";
export const CONSENT_PURPOSE = "recruitment";
export const DEFAULT_RETENTION_MONTHS = 12;

export type NoticeLang = "en" | "bn";

export function noticePath(lang: NoticeLang): string {
  return path.join(/* turbopackIgnore: true */ process.cwd(), "src", "content", `consent.${lang}.md`);
}

/** Splits a notice file into its version and body (front matter removed). */
export function parseNotice(raw: string): { version: string | null; body: string } {
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!m) return { version: null, body: raw.trim() };
  const v = m[1].match(/^version:\s*(.+)$/m);
  return { version: v ? v[1].trim() : null, body: raw.slice(m[0].length).trim() };
}

export async function readNotice(lang: NoticeLang): Promise<{ version: string | null; body: string }> {
  return parseNotice(await readFile(noticePath(lang), "utf8"));
}
