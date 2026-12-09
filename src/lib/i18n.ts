// Message catalogue reader (Plan 5.8, FR-M20-01). Owner: Person A. Files are split per owner
// (task_distribution section 3): en.core / en.shell (A), en.agents (B), en.hiring (C), and the same for bn.
// Missing Bangla keys fall back to English, then to the key itself, so a half-translated page never shows blanks.
import bnAgents from "@/messages/bn.agents.json";
import bnCore from "@/messages/bn.core.json";
import bnHiring from "@/messages/bn.hiring.json";
import bnShell from "@/messages/bn.shell.json";
import enAgents from "@/messages/en.agents.json";
import enCore from "@/messages/en.core.json";
import enHiring from "@/messages/en.hiring.json";
import enShell from "@/messages/en.shell.json";

export type Locale = "en" | "bn";
export const LOCALES: Locale[] = ["en", "bn"];
export const LOCALE_NAMES: Record<Locale, string> = { en: "English", bn: "বাংলা" };

export const catalogues: Record<Locale, Record<string, string>> = {
  en: { ...enCore, ...enShell, ...enAgents, ...enHiring },
  bn: { ...bnCore, ...bnShell, ...bnAgents, ...bnHiring },
};

export const asLocale = (v: string | undefined | null): Locale => (v === "bn" ? "bn" : "en");

/** Replaces {name} placeholders. A missing value leaves the placeholder visible, which makes the bug easy to see. */
export function format(message: string, vars?: Record<string, string | number>): string {
  return vars ? message.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : message;
}

/** Translate a key for a locale, falling back to English, then to the key. */
export function t(key: string, locale: Locale = "en", vars?: Record<string, string | number>): string {
  return format(catalogues[locale][key] ?? catalogues.en[key] ?? key, vars);
}
