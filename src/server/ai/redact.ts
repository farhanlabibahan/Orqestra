// Redaction before any model sees a document (Plan 8.4, AI-10). Owner: Person B.
// Best-effort: its limit is measured by the bias test, not assumed.
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const PHONE = /\+?\d[\d \t().-]{6,}\d/g; // no newline: never join numbers across lines
const URLS = /(?:https?:\/\/|www\.)\S+|(?:[\w-]+\.)?linkedin\.com\S*/gi;
const PERSONAL_LINE =
  /^.*\b(?:date of birth|dob|born|age|gender|sex|marital|religion|nationality|father|mother|photo)\b.*$/gim;

// Year ranges ("2019 - 2021") and ISO dates look like phone numbers but carry
// work history the evaluator needs, so they are kept.
const KEEP_NUMBER = /^(?:\d{4}\s*[-\u2013\u2014]\s*\d{4}|\d{4}[-/.]\d{2}[-/.]\d{2})$/;

function redactPhone(m: string): string {
  const digits = m.replace(/\D/g, "").length;
  if (digits < 8 || KEEP_NUMBER.test(m.trim())) return m;
  return "[phone]";
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function redact(text: string, candidateName: string): string {
  // Whole lines first, so an email inside a removed line is not half-masked.
  let out = text
    .replace(PERSONAL_LINE, "[removed]")
    .replace(EMAIL, "[email]")
    .replace(URLS, "[link]")
    .replace(PHONE, redactPhone);
  // Trim punctuation first so "Md." counts as the 2-letter "Md".
  const parts = candidateName
    .split(/[\s,]+/)
    .map((p) => p.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""))
    .filter((p) => p.length > 2);
  for (const part of parts) {
    // Letter boundaries so "Ann" does not eat "Annual".
    out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(part)}(?![\\p{L}\\p{N}])`, "giu"), "[name]");
  }
  return out;
}
