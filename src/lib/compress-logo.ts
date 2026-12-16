// Issue #6: shrink an uploaded company logo in the browser before it is sent.
// Large photos (many MB, thousands of pixels) are scaled to fit LOGO_MAX_EDGE and re-encoded,
// so the server stores and every page serves a small image. Browser-only (canvas).
import { LOGO_MAX_BYTES } from "@/lib/setup-schema";

export const LOGO_MAX_EDGE = 512;
/** Larger files are refused before decoding, to keep the browser responsive. */
export const LOGO_MAX_INPUT_BYTES = 25 * 1024 * 1024;
const TARGET_BYTES = 300 * 1024;

/** Width and height scaled down (never up) to fit inside a max × max square. */
export function fitWithin(width: number, height: number, max = LOGO_MAX_EDGE): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

function encode(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

export async function compressLogo(file: File): Promise<File> {
  return compressImage(file, { maxEdge: LOGO_MAX_EDGE, targetBytes: TARGET_BYTES, maxBytes: LOGO_MAX_BYTES, name: "logo" });
}

/** Same as compressLogo with other limits; also used for employee photos (issue #18). */
export async function compressImage(file: File, opts: { maxEdge: number; targetBytes: number; maxBytes: number; name: string }): Promise<File> {
  const { maxEdge, targetBytes, maxBytes, name } = opts;
  const bitmap = await createImageBitmap(file);
  try {
    let edge = maxEdge;
    let best: Blob | null = null;
    while (edge >= 64) {
      const { width, height } = fitWithin(bitmap.width, bitmap.height, edge);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) break;
      ctx.drawImage(bitmap, 0, 0, width, height);
      // WebP keeps transparency and is small; browsers that cannot encode it return PNG instead.
      for (const quality of [0.9, 0.8, 0.7]) {
        const blob = await encode(canvas, "image/webp", quality);
        if (blob && (!best || blob.size < best.size)) best = blob;
        if (blob && blob.type !== "image/webp") break;
        if (best && best.size <= targetBytes) break;
      }
      if (best && best.size <= targetBytes) break;
      edge = Math.floor(edge * 0.75);
    }
    if (!best || best.size > maxBytes) return file;
    if (best.size >= file.size && file.size <= maxBytes && bitmap.width <= maxEdge && bitmap.height <= maxEdge) return file;
    const ext = best.type === "image/webp" ? "webp" : "png";
    return new File([best], `${name}.${ext}`, { type: best.type });
  } finally { bitmap.close(); }
}
