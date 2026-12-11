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
