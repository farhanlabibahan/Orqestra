import { describe, expect, it } from "vitest";
import { CHUNK_OVERLAP, CHUNK_SIZE, chunkText } from "./chunks";

describe("chunkText", () => {
  it("returns nothing for empty or blank text", () => {
    expect(chunkText("")).toEqual([]);
    expect(chunkText("  \n\t ")).toEqual([]);
  });

  it("keeps short text as one chunk", () => {
    expect(chunkText("hello world")).toEqual(["hello world"]);
  });

  it("keeps text of exactly 800 characters as one chunk", () => {
    const t = "a".repeat(CHUNK_SIZE);
    expect(chunkText(t)).toEqual([t]);
  });

  it("splits 801 characters into two chunks that overlap by 100", () => {
    const t = Array.from({ length: 801 }, (_, i) => String.fromCharCode(97 + (i % 26))).join("");
    const chunks = chunkText(t);
    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toHaveLength(800);
    expect(chunks[0].slice(-CHUNK_OVERLAP)).toBe(chunks[1].slice(0, CHUNK_OVERLAP));
    expect(chunks[1]).toBe(t.slice(700));
  });

  it("uses a 700 step and covers the whole text", () => {
    const t = Array.from({ length: 2500 }, (_, i) => String.fromCharCode(97 + ((i * 7) % 26))).join("");
    const chunks = chunkText(t);
    expect(chunks.map((c) => c.length)).toEqual([800, 800, 800, 400]);
    let rebuilt = chunks[0];
    for (const c of chunks.slice(1)) rebuilt += c.slice(CHUNK_OVERLAP);
    expect(rebuilt).toBe(t);
  });

  it("handles Bangla text", () => {
    const t = "বাংলা ".repeat(400);
    const chunks = chunkText(t);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.length <= CHUNK_SIZE)).toBe(true);
  });

  it("never splits a surrogate pair", () => {
    const t = "😀".repeat(900);
    for (const c of chunkText(t)) {
      expect(c.charCodeAt(0) >= 0xdc00 && c.charCodeAt(0) <= 0xdfff).toBe(false);
      const last = c.charCodeAt(c.length - 1);
      expect(last >= 0xd800 && last <= 0xdbff).toBe(false);
    }
  });

  it("rejects invalid settings", () => {
    expect(() => chunkText("abc", 100, 100)).toThrow();
  });
});
