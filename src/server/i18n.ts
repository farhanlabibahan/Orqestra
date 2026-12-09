// Server-side translation for the signed-in person's language. Owner: Person A.
import { asLocale, t as translate, type Locale } from "@/lib/i18n";
import { readSession } from "@/server/session";

export async function getLocale(): Promise<Locale> {
  return asLocale((await readSession())?.locale);
}

/** `const t = await getT(); t("leave.title")`. Placeholders: t("leave.days", { n: 3 }). */
export async function getT() {
  const locale = await getLocale();
  return (key: string, vars?: Record<string, string | number>) => translate(key, locale, vars);
}
