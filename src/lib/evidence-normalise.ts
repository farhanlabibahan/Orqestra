// Verbatim-quote check (Plan 8.10, FR-M10-05, AI-13). Owner: Person C.
// Pure code with no I/O, so the candidate page and the evaluation scripts can share it.

/** The shortest normalised quote that can count as evidence. */
export const MIN_QUOTE_CHARS = 12;

/**
 * NFKC, lower case, and every run of characters that is not a letter, mark or number becomes one space.
 * `\p{M}` keeps Bangla vowel signs and other combining marks, so Bangla words survive intact.
 */
export const normalise = (s: string): string =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();

/** True when the quote, after normalising, is at least 12 characters and appears in the source. */
export const quoteInSource = (quote: string | null | undefined, source: string | null | undefined): boolean => {
  if (!quote || !source) return false;
  const q = normalise(quote);
  return q.length >= MIN_QUOTE_CHARS && normalise(source).includes(q);
};

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Where the quote sits in the original text, for highlighting the source passage.
 * Matches word by word, ignoring case, spacing and punctuation between words, like quoteInSource.
 * Returns null when the quote is not in the text (the NEEDS_VERIFICATION case).
 */
export function findQuote(text: string, quote: string | null | undefined): { start: number; end: number } | null {
  if (!quote || normalise(quote).length < MIN_QUOTE_CHARS) return null;
  const words = quote.normalize("NFKC").split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
  if (words.length === 0) return null;
  const re = new RegExp(words.map(escapeRe).join("[^\\p{L}\\p{M}\\p{N}]+"), "iu");
  const m = re.exec(text.normalize("NFKC"));
  return m ? { start: m.index, end: m.index + m[0].length } : null;
}
