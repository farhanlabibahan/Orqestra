import { connection } from "next/server";
import { setLocaleAction } from "@/app/locale-actions";
import { PageHeader } from "@/components/ui/PageHeader";
import { LOCALES, LOCALE_NAMES } from "@/lib/i18n";
import { getLocale, getT } from "@/server/i18n";

export const instant = false;

export default async function PreferencesPage() {
  await connection();
  const [t, locale] = await Promise.all([getT(), getLocale()]);

  return (
    <>
      <PageHeader title={t("account.preferences")} />
      <section aria-labelledby="preference-language" className="max-w-md border border-line p-5">
        <h2 id="preference-language" className="mb-4 text-[17px] font-semibold text-ink">{t("account.language")}</h2>
        <div className="flex flex-wrap gap-2">
          {LOCALES.map((language) => (
            <form key={language} action={setLocaleAction.bind(null, language)}>
              <button type="submit" lang={language} aria-pressed={language === locale} disabled={language === locale}
                className={`min-h-10 min-w-24 border px-4 text-sm focus-visible:outline-brand ${language === locale ? "border-brand bg-tint text-brand-strong" : "border-line text-ink hover:bg-tint"}`}>
                {LOCALE_NAMES[language]}
              </button>
            </form>
          ))}
        </div>
      </section>
    </>
  );
}
