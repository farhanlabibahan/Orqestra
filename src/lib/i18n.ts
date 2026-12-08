// Message catalogue reader (Plan 5.8). Owner: Person A. Files are split per owner
// (task_distribution section 3): en.core / en.agents / en.hiring, and the same for bn.
// PHASE 0: keys in use are in en.core.json; missing keys return the key itself.
import bnAgents from "@/messages/bn.agents.json";
import bnCore from "@/messages/bn.core.json";
import bnHiring from "@/messages/bn.hiring.json";
import enAgents from "@/messages/en.agents.json";
import enCore from "@/messages/en.core.json";
import enHiring from "@/messages/en.hiring.json";

export type Locale = "en" | "bn";

const catalogues: Record<Locale, Record<string, string>> = {
  en: { ...enCore, ...enAgents, ...enHiring },
  bn: { ...bnCore, ...bnAgents, ...bnHiring },
};

/** Translate a key for the current locale, falling back to English, then to the key. */
export function t(key: string, locale: Locale = "en"): string {
  return catalogues[locale][key] ?? catalogues.en[key] ?? key;
}
