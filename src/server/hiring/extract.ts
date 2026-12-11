// Resume text extraction (FR-M9-08): unpdf for PDF, mammoth for DOCX. Returns null when nothing can be read.
import type { UploadExt } from "./intake";

export async function extractText(bytes: Uint8Array, ext: UploadExt): Promise<string | null> {
  if (ext === "pdf") {
    const { extractText: pdfText } = await import("unpdf");
    const { text } = await pdfText(new Uint8Array(bytes), { mergePages: true });
    const t = (Array.isArray(text) ? text.join("\n") : text).trim();
    return t || null;
  }
  const mammoth = await import("mammoth");
  const { value } = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
  const t = value.trim();
  return t || null;
}
