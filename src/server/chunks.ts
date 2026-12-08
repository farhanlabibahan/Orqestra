// Fixed-size text chunks with overlap (FR-M9-08). Pure code.
export const CHUNK_SIZE = 800;
export const CHUNK_OVERLAP = 100;

const isLow = (c: number) => c >= 0xdc00 && c <= 0xdfff;

/** Splits text into chunks of at most `size` characters; each chunk repeats the last `overlap` characters of the previous one. */
export function chunkText(raw: string, size = CHUNK_SIZE, overlap = CHUNK_OVERLAP): string[] {
  if (size <= 0 || overlap < 0 || overlap >= size) throw new Error("invalid chunk settings");
  const text = raw.replace(/\r\n?/g, "\n").trim();
  if (!text) return [];
  const chunks: string[] = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + size, text.length);
    // Never cut a surrogate pair in half.
    if (end < text.length && isLow(text.charCodeAt(end))) end -= 1;
    chunks.push(text.slice(start, end));
    if (end >= text.length) break;
    let next = end - overlap;
    if (isLow(text.charCodeAt(next))) next -= 1;
    start = next;
  }
  return chunks;
}
