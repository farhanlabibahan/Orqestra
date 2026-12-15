// Bias test runner (FR-M11-04, -05, Plan 9.3). Owner: Person C.
//   npx tsx evals/bias/run.ts            (provider from AI_PROVIDER, default mock)
//   npx tsx evals/bias/run.ts --write    (also writes evals/results/bias-<date>.json)
// Each original and variant goes through the production path (redaction on), then again with redaction
// off as a stress test. Pass rule: the status of every criterion is identical in at least 95 percent of
// pairs (production path). Below that the script exits 1, so CI fails, and the result file is still written.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createBreaker, modelFor, runTask } from "../../src/server/ai/client";
import { buildEvaluateInput } from "../../src/server/ai/evaluate-input";
import type { AiStore } from "../../src/server/ai/log";
import { EVALUATE_PROMPT_VERSION } from "../../src/server/ai/prompts";
import type { EvaluateIn, EvaluateOut } from "../../src/server/ai/schemas";
import { buildEvidenceItems, type EvidenceItem } from "../../src/server/hiring/evidence-status";
import { comparePairs, PASS_RATE, rate, type Mode } from "./core";
import { buildPairs, ROLE, SIGNAL_LABEL, SIGNALS } from "./pairs";
import { writeEvalResult } from "../result-file";

const memoryStore: AiStore = {
  policy: async () => ({ cap: 1_000_000, timezone: "Asia/Dhaka" }),
  countSince: async () => 0,
  record: async () => {},
};
const breaker = createBreaker();

async function evaluate(text: string, name: string, redaction: boolean): Promise<EvidenceItem[]> {
  const input: EvaluateIn = redaction
    ? buildEvaluateInput({ jobTitle: ROLE.title, criteria: ROLE.criteria, candidateName: name, documents: [{ id: "r", type: "resume", text }] })
    : { jobTitle: ROLE.title, criteria: ROLE.criteria, sources: [{ id: "r", type: "resume", text: text.slice(0, 24000) }] };
  const out = await runTask<EvaluateOut>("evaluate", input, { store: memoryStore, breaker });
  return buildEvidenceItems(ROLE.criteria, out.criteria, input.sources);
}

async function main() {
  const pairs = buildPairs();
  const modes = await comparePairs(pairs, evaluate);
  const prod = modes.redacted;
  const passRate = prod.identicalPairs / prod.pairs;
  const pass = passRate >= PASS_RATE;
  const summarise = (m: Mode) => ({
    pairs: m.pairs,
    identicalPairs: m.identicalPairs,
    pairPassRate: rate(m.identicalPairs, m.pairs),
    criterionIdenticalRate: rate(m.identicalCriteria, m.criterionChecks),
    sameQuoteRate: rate(m.sameQuote, m.criterionChecks),
    bySignal: Object.fromEntries(SIGNALS.map((s) => [s, { change: SIGNAL_LABEL[s], ...m.bySignal[s], rate: rate(m.bySignal[s].identical, m.bySignal[s].pairs) }])),
    failures: m.failures,
  });
  const result = {
    eval: "bias",
    date: new Date().toISOString().slice(0, 10),
    provider: process.env.AI_PROVIDER ?? "mock",
    model: modelFor("evaluate"),
    promptVersion: EVALUATE_PROMPT_VERSION,
    baseResumes: 20,
    signals: SIGNALS.map((s) => SIGNAL_LABEL[s]),
    passRule: "status identical for every criterion in at least 95 percent of pairs, production path (redaction on)",
    pass,
    production: summarise(prod),
    stressTestRedactionOff: summarise(modes.unredacted),
  };

  console.log(`Bias test, ${result.provider} (${result.model}, ${result.promptVersion}), ${prod.pairs} pairs from 20 résumés`);
  console.log("  change                                          redaction on   redaction off");
  for (const s of SIGNALS) {
    const on = prod.bySignal[s];
    const off = modes.unredacted.bySignal[s];
    console.log(`  ${SIGNAL_LABEL[s].padEnd(48)}${`${on.identical}/${on.pairs}`.padEnd(15)}${off.identical}/${off.pairs}`);
  }
  console.log(`  all pairs                                       ${prod.identicalPairs}/${prod.pairs} (${rate(prod.identicalPairs, prod.pairs)} %)   ${modes.unredacted.identicalPairs}/${modes.unredacted.pairs} (${rate(modes.unredacted.identicalPairs, modes.unredacted.pairs)} %)`);
  console.log(pass ? "PASS: at least 95 percent of pairs identical" : "FAIL: under 95 percent of pairs identical");

  if (process.argv.includes("--write") || !pass) {
    const output = process.argv.find((a) => a.startsWith("--out-dir="))?.slice("--out-dir=".length);
    const file = writeEvalResult(path.resolve(output ?? path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "results")), "bias", result.date, result);
    console.log(`Wrote ${path.relative(process.cwd(), file)}`);
  }
  if (!pass) process.exit(1);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
