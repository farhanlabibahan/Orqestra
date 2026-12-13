import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildDataset, ROLE } from "../../../evals/evidence/dataset";

describe("evidence evaluation set (FR-M11-03)", () => {
  const data = buildDataset();
  it("has 30 résumés for one role with 6 criteria, 10 of them mixed Bangla", () => {
    expect(data).toHaveLength(30);
    expect(ROLE.criteria).toHaveLength(6);
    expect(data.filter((r) => r.mixedBangla)).toHaveLength(10);
    expect(data.filter((r) => r.mixedBangla).every((r) => /[ঀ-৿]/.test(r.text))).toBe(true);
  });
  it("is deterministic and carries no names or contact details", () => {
    expect(buildDataset()).toEqual(data);
    for (const r of data) {
      expect(r.text).not.toMatch(/@|\+?880\d|https?:/);
      expect(r.text.split("\n")[0]).toMatch(/^Candidate \d\d$/);
    }
  });
  it("mixes supported and unsupported criteria", () => {
    const flags = data.flatMap((r) => Object.values(r.designed));
    const yes = flags.filter(Boolean).length;
    expect(yes).toBeGreaterThan(40);
    expect(flags.length - yes).toBeGreaterThan(40);
  });
  it("has one label row per résumé and criterion", () => {
    const labels = JSON.parse(readFileSync(path.join(__dirname, "../../../evals/evidence/labels.json"), "utf8"));
    expect(labels).toHaveLength(180);
    expect(new Set(labels.map((l: { resume: string; criterion: string }) => `${l.resume}:${l.criterion}`)).size).toBe(180);
  });
});
