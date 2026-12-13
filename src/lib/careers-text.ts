// Text for the public careers pages (M13). Owner: Person C. Safe to import from client components.
import { t, type Locale } from "@/lib/i18n";

/** t() with {name} placeholders filled in. */
export function tc(key: string, lang: Locale, vars: Record<string, string> = {}): string {
  return t(key, lang).replace(/\{(\w+)\}/g, (m, k: string) => vars[k] ?? m);
}

/** Bangla script needs about 4 px more line height than Latin text (design note for C-17). */
export const BN_LEADING = "[&_p]:leading-[calc(1.5em+4px)] [&_li]:leading-[calc(1.5em+4px)] [&_label]:leading-[calc(1.5em+4px)] [&_dd]:leading-[calc(1.5em+4px)]";
