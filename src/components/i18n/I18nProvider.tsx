"use client";
// Gives client components the same translations the server uses. Owner: Person A.
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { catalogues, format, type Locale } from "@/lib/i18n";

type Ctx = { locale: Locale; t: (key: string, vars?: Record<string, string | number>) => string };
const I18nContext = createContext<Ctx>({ locale: "en", t: (k, v) => format(catalogues.en[k] ?? k, v) });

export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const value = useMemo<Ctx>(() => ({ locale, t: (key, vars) => format(catalogues[locale][key] ?? catalogues.en[key] ?? key, vars) }), [locale]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export const useT = () => useContext(I18nContext).t;
export const useLocale = () => useContext(I18nContext).locale;
