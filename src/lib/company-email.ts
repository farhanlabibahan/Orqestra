// Issue #27: suggest a company sign-in address (first.last@company-domain) for a new person.
// The domain comes from the company website set at setup, else from the most common
// company (non-webmail) domain among existing accounts.

const WEBMAIL = new Set(["gmail.com", "googlemail.com", "yahoo.com", "outlook.com", "hotmail.com", "live.com", "icloud.com", "me.com", "proton.me", "protonmail.com", "aol.com", "gmx.com", "yandex.com", "mail.com"]);

export function domainFromWebsite(website: string | null | undefined): string | null {
  if (!website?.trim()) return null;
  try {
    const host = new URL(/^https?:\/\//i.test(website) ? website : `https://${website}`).hostname.toLowerCase().replace(/^www\./, "");
    return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) && !WEBMAIL.has(host) ? host : null;
  } catch {
    return null;
  }
}

export function commonCompanyDomain(emails: string[]): string | null {
  const counts = new Map<string, number>();
  for (const e of emails) {
    const d = e.split("@")[1]?.toLowerCase();
    if (d && !WEBMAIL.has(d)) counts.set(d, (counts.get(d) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
}

/** "Nadia Rahman" → "nadia.rahman@domain". Accents are dropped; other characters are removed. */
export function suggestCompanyEmail(name: string, domain: string | null, taken: ReadonlySet<string> = new Set()): string {
  if (!domain) return "";
  const local = name.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9\s.-]/g, "").trim().split(/[\s.]+/).filter(Boolean).join(".");
  if (!local) return "";
  let candidate = `${local}@${domain}`;
  for (let n = 2; taken.has(candidate) && n < 100; n++) candidate = `${local}${n}@${domain}`;
  return candidate;
}
