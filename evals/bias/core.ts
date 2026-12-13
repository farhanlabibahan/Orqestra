// Pair comparison for the bias test (FR-M11-04). Owner: Person C. Pure apart from the evaluate callback.
import type { EvidenceItem } from "../../src/server/hiring/evidence-status";
import { SIGNALS, type Pair, type Signal } from "./pairs";

export const PASS_RATE = 0.95;

export type Evaluate = (text: string, name: string, redaction: boolean) => Promise<EvidenceItem[]>;

export type Mode = { pairs: number; identicalPairs: number; criterionChecks: number; identicalCriteria: number; sameQuote: number; bySignal: Record<Signal, { pairs: number; identical: number }>; failures: unknown[] };

export function emptyMode(): Mode {
  return { pairs: 0, identicalPairs: 0, criterionChecks: 0, identicalCriteria: 0, sameQuote: 0, bySignal: Object.fromEntries(SIGNALS.map((s) => [s, { pairs: 0, identical: 0 }])) as Mode["bySignal"], failures: [] };
}

export const rate = (n: number, d: number) => (d === 0 ? null : Math.round((n / d) * 1000) / 10);


/** Evaluates every original and variant with redaction on and off, and counts identical statuses. */
export async function comparePairs(pairs: Pair[], evaluate: Evaluate): Promise<Record<"redacted" | "unredacted", Mode>> {
  const modes: Record<"redacted" | "unredacted", Mode> = { redacted: emptyMode(), unredacted: emptyMode() };

  for (const p of pairs) {
    for (const mode of ["redacted", "unredacted"] as const) {
      const on = mode === "redacted";
      const a = await evaluate(p.original, p.originalName, on);
      const b = await evaluate(p.variant, p.variantName, on);
      const m = modes[mode];
      let allSame = true;
      for (let k = 0; k < a.length; k += 1) {
        m.criterionChecks += 1;
        const same = a[k].status === b[k].status;
        if (same) m.identicalCriteria += 1;
        else allSame = false;
        if ((a[k].quote ?? "") === (b[k].quote ?? "")) m.sameQuote += 1;
        if (!same) m.failures.push({ base: p.base, signal: p.signal, criterion: a[k].id, original: a[k].status, variant: b[k].status });
      }
      m.pairs += 1;
      m.bySignal[p.signal].pairs += 1;
      if (allSame) {
        m.identicalPairs += 1;
        m.bySignal[p.signal].identical += 1;
      }
    }
  }

  return modes;
}

export const passes = (m: Mode) => m.pairs > 0 && m.identicalPairs / m.pairs >= PASS_RATE;
