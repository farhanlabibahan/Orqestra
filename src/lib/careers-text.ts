// Text for the public careers pages (M13). Owner: Person C. Safe to import from client components.
import { t, type Locale } from "@/lib/i18n";

/** t() with {name} placeholders filled in. */
export function tc(key: string, lang: Locale, vars: Record<string, string> = {}): string {
  return t(key, lang).replace(/\{(\w+)\}/g, (m, k: string) => vars[k] ?? m);
}
