import { t } from "@/lib/i18n";

export function agentText(locale: string, message: string, values: Record<string, string | number> = {}) {
  const key = `agents.${message}`;
  const translated = t(key, locale === "bn" ? "bn" : "en");
  return (translated === key ? message : translated).replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    Object.hasOwn(values, name) ? String(values[name]) : placeholder);
}
