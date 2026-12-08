import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { extractText } from "./extract";
import { LOW_TEXT_CHARS, textStateOf } from "./intake";

const dir = path.join(process.cwd(), "prisma", "fixtures", "resumes");
const read = (f: string) => readFile(path.join(dir, f)).then((b) => new Uint8Array(b));

describe("extractText on the fixture resumes", () => {
  it("reads a text PDF", async () => {
    const t = await extractText(await read("01-nusrat-jahan.pdf"), "pdf");
    expect(t).toContain("Led a support team of 8 agents across two shifts.");
    expect(textStateOf(t)).toBe("ok");
  });

  it("reads a DOCX with Bangla", async () => {
    const t = await extractText(await read("02-tanvir-ahmed.docx"), "docx");
    expect(t).toContain("Used Freshdesk for all tickets.");
    expect(t).toContain("বাংলা");
  });

  it("flags the scan-like PDF as low text", async () => {
    const t = await extractText(await read("08-arif-khan-scan.pdf"), "pdf");
    expect((t ?? "").length).toBeLessThan(LOW_TEXT_CHARS);
    expect(textStateOf(t)).toBe("low");
  });

  it("throws on corrupt input so the caller can fall back to text = null", async () => {
    await expect(extractText(new TextEncoder().encode("%PDF-1.4 broken"), "pdf")).rejects.toThrow();
    await expect(extractText(new Uint8Array([1, 2, 3]), "docx")).rejects.toThrow();
  });

  it("textStateOf covers null, blank and long text", () => {
    expect(textStateOf(null)).toBe("failed");
    expect(textStateOf("  ")).toBe("failed");
    expect(textStateOf("x".repeat(LOW_TEXT_CHARS))).toBe("ok");
  });
});
