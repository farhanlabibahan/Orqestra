import { describe, expect, it } from "vitest";
import { findQuote, MIN_QUOTE_CHARS, normalise, quoteInSource } from "./evidence-normalise";

const resume = `Customer Care Supervisor, Brightline Telecom (2019 – 2024)
Supervised 6 agents and ran daily briefings.  Resolved "escalated" complaints directly with customers.
ঢাকা বিশ্ববিদ্যালয় থেকে স্নাতক। গ্রাহক সেবায় পাঁচ বছরের অভিজ্ঞতা।`;

describe("normalise", () => {
  it("lower-cases, folds punctuation and collapses spacing", () => {
    expect(normalise("  Hello,   WORLD!! ")).toBe("hello world");
    expect(normalise("“Quoted” — text")).toBe("quoted text");
  });
  it("applies NFKC (full-width letters and ligatures)", () => {
    expect(normalise("ＳＱＬ ﬁle")).toBe("sql file");
  });
  it("keeps Bangla vowel signs", () => {
    const word = "বিশ্ববিদ্যালয়";
    expect(normalise(word)).toBe(word.normalize("NFKC"));
    expect(normalise(word)).toContain("ি");
  });
});

describe("quoteInSource", () => {
  it("matches across case, spacing and quote marks", () => {
    expect(quoteInSource("supervised 6 AGENTS and   ran daily briefings", resume)).toBe(true);
    expect(quoteInSource("Resolved “escalated” complaints directly", resume)).toBe(true);
    expect(quoteInSource("Resolved escalated complaints, directly", resume)).toBe(true);
  });
  it("matches across a line break in the source", () => {
    expect(quoteInSource("ran daily briefings. Resolved", resume)).toBe(true);
  });
  it("rejects altered text", () => {
    expect(quoteInSource("Supervised 8 agents and ran daily briefings", resume)).toBe(false);
    expect(quoteInSource("Supervised six agents and ran daily briefings", resume)).toBe(false);
    expect(quoteInSource("Managed 6 agents and ran daily briefings", resume)).toBe(false);
  });
  it(`rejects quotes shorter than ${MIN_QUOTE_CHARS} normalised characters`, () => {
    expect(quoteInSource("6 agents", resume)).toBe(false);
    expect(quoteInSource("!!! agents !!!", resume)).toBe(false);
  });
  it("rejects empty quotes and sources", () => {
    expect(quoteInSource(null, resume)).toBe(false);
    expect(quoteInSource("", resume)).toBe(false);
    expect(quoteInSource("Supervised 6 agents", null)).toBe(false);
  });
  it("matches Bangla text and fails when a vowel sign is removed", () => {
    expect(quoteInSource("গ্রাহক সেবায় পাঁচ বছরের অভিজ্ঞতা", resume)).toBe(true);
    // "বিশ্ববিদ্যালয়" without the ি vowel sign is a different word.
    expect(quoteInSource("ঢাকা বশ্ববিদ্যালয় থেকে স্নাতক", resume)).toBe(false);
  });
});

describe("findQuote", () => {
  it("finds the passage across case, spacing and punctuation", () => {
    const r = findQuote(resume, "supervised 6 AGENTS and ran daily briefings");
    expect(r).not.toBeNull();
    expect(resume.slice(r!.start, r!.end)).toBe("Supervised 6 agents and ran daily briefings");
    const q = findQuote(resume, "ran daily briefings. Resolved");
    expect(resume.slice(q!.start, q!.end)).toBe("ran daily briefings.  Resolved");
  });
  it("finds Bangla passages", () => {
    const r = findQuote(resume, "গ্রাহক সেবায় পাঁচ বছরের");
    expect(resume.slice(r!.start, r!.end)).toBe("গ্রাহক সেবায় পাঁচ বছরের");
  });
  it("returns null when the quote is not in the text or too short", () => {
    expect(findQuote(resume, "Supervised 8 agents and ran daily briefings")).toBeNull();
    expect(findQuote(resume, "6 agents")).toBeNull();
    expect(findQuote(resume, null)).toBeNull();
  });
});
