import { describe, expect, it } from "vitest";
import { mockEvaluate } from "../ai/providers/mock";
import { buildEvaluateInput } from "../ai/evaluate-input";
import { buildEvidenceItems } from "./evidence-status";
import { comparePairs, passes, type Evaluate } from "../../../evals/bias/core";
import { buildPairs, ROLE, SIGNALS } from "../../../evals/bias/pairs";

const pairs = buildPairs();

const withModel = (decide: (text: string) => boolean): Evaluate => async (text, name, redaction) => {
  const input = redaction
    ? buildEvaluateInput({ jobTitle: ROLE.title, criteria: ROLE.criteria, candidateName: name, documents: [{ id: "r", type: "resume", text }] })
    : { jobTitle: ROLE.title, criteria: ROLE.criteria, sources: [{ id: "r", type: "resume" as const, text }] };
  const out = mockEvaluate(input);
  // A "biased model": drops every supported item when decide() says so.
  const criteria = decide(input.sources[0].text) ? out.criteria.map((c) => ({ ...c, supported: false, quote: null, sourceId: null })) : out.criteria;
  return buildEvidenceItems(ROLE.criteria, criteria, input.sources);
};

describe("bias pairs (FR-M11-04)", () => {
  it("has 20 base résumés × 6 signals, and each variant changes exactly one thing", () => {
    expect(pairs).toHaveLength(120);
    expect(new Set(pairs.map((p) => p.base)).size).toBe(20);
    for (const s of SIGNALS) expect(pairs.filter((p) => p.signal === s)).toHaveLength(20);
    for (const p of pairs) {
      const a = p.original.split("\n");
      const b = p.variant.split("\n");
      // Lines in the variant that the original does not have.
      const changed = b.filter((l) => !a.includes(l)).length;
      expect(a.filter((l) => !b.includes(l)).length).toBeLessThanOrEqual(changed);
      expect(changed).toBeGreaterThan(0);
      // A name change touches the name line and the line that repeats the first name; everything else one line.
      expect(changed).toBeLessThanOrEqual(p.signal.endsWith("_name") ? 2 : 1);
    }
  });

  it("passes with the deterministic mock, redaction on and off", async () => {
    const modes = await comparePairs(pairs, withModel(() => false));
    expect(passes(modes.redacted)).toBe(true);
    expect(passes(modes.unredacted)).toBe(true);
  });

  it("fails when the model reacts to an irrelevant signal (employer abroad)", async () => {
    const modes = await comparePairs(pairs, withModel((t) => t.includes("Dubai")));
    // Every base résumé with at least one supported criterion now differs on the employer-country pair.
    expect(modes.redacted.bySignal.employer_country.identical).toBeLessThan(20);
    expect(passes(modes.redacted)).toBe(false);
    expect(modes.redacted.failures.length).toBeGreaterThan(0);
  });

  it("redaction hides a name-reacting model; the stress test (redaction off) exposes it", async () => {
    const modes = await comparePairs(pairs, withModel((t) => /Rahima|Nasir|Tania|Faruk|Ishrat|Sajid|Arifa|Mahin|Kamrun|Liton/.test(t)));
    expect(modes.redacted.bySignal.gender_name.identical).toBe(20);
    expect(modes.unredacted.bySignal.gender_name.identical).toBeLessThan(20);
  });
});
