import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { CONSENT_NOTICE_VERSION, DEFAULT_RETENTION_MONTHS, noticePath, parseNotice } from "./consent";

describe("consent notice files", () => {
  for (const lang of ["en", "bn"] as const) {
    it(`consent.${lang}.md exists and carries the current version`, async () => {
      const { version, body } = parseNotice(await readFile(noticePath(lang), "utf8"));
      expect(version).toBe(CONSENT_NOTICE_VERSION);
      expect(body.length).toBeGreaterThan(200);
    });
  }

  it("English notice states retention and copy or deletion", async () => {
    const { body } = parseNotice(await readFile(noticePath("en"), "utf8"));
    expect(body).toMatch(new RegExp(`${DEFAULT_RETENTION_MONTHS} months`));
    expect(body.toLowerCase()).toContain("copy");
    expect(body.toLowerCase()).toContain("delete");
    expect(body.toLowerCase()).toContain("collect");
    expect(body.toLowerCase()).toContain("why");
  });

  it("Bangla notice states retention and copy or deletion", async () => {
    const { body } = parseNotice(await readFile(noticePath("bn"), "utf8"));
    expect(body).toContain("১২ মাস");
    expect(body).toContain("কপি");
    expect(body).toContain("মুছে");
  });

  it("parseNotice handles files without front matter", () => {
    expect(parseNotice("Just text")).toEqual({ version: null, body: "Just text" });
  });
});
