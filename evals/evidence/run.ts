// Evidence evaluation runner (FR-M11-03, Plan 9.2). Owner: Person C.
//   npx tsx evals/evidence/run.ts            (provider from AI_PROVIDER, default mock)
//   npx tsx evals/evidence/run.ts --write    (also writes evals/results/evidence-<date>.json)
// Goes through the production path: redaction, runTask('evaluate'), and the core's status derivation.
// Needs no database: the AI call log goes to memory.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { modelFor, runTask, createBreaker } from "../../src/server/ai/client";
import { buildEvaluateInput } from "../../src/server/ai/evaluate-input";
import type { AiStore } from "../../src/server/ai/log";
import { EVALUATE_PROMPT_VERSION } from "../../src/server/ai/prompts";
import type { EvaluateOut } from "../../src/server/ai/schemas";
import { quoteInSource } from "../../src/lib/evidence-normalise";
import { buildEvidenceItems } from "../../src/server/hiring/evidence-status";
import { buildDataset, ROLE } from "./dataset";
import { writeEvalResult } from "../result-file";

const TARGETS = { quotePrecision: 0.95, supportAgreement: 0.85, fabricationRate: 0.05 };

type Label = { resume: string; criterion: string; markerA: boolean | null; markerB: boolean | null };

const memoryStore: AiStore = {
  policy: async () => ({ cap: 1_000_000, timezone: "Asia/Dhaka" }),
  countSince: async () => 0,
  record: async () => {},
};

const pct = (n: number, d: number) => (d === 0 ? null : Math.round((n / d) * 1000) / 10);

async function main() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const labels: Label[] = JSON.parse(readFileSync(path.join(here, "labels.json"), "utf8"));
  const dataset = buildDataset();
  const breaker = createBreaker();

  let quotes = 0;
  let quotesFound = 0;
  let shownSourcedNotFound = 0;
  let agreeA = 0, agreeB = 0, agreeDesigned = 0, markedA = 0, markedB = 0, total = 0;
  const perResume: { id: string; mixedBangla: boolean; statuses: Record<string, string> }[] = [];

  for (const r of dataset) {
    const input = buildEvaluateInput({ jobTitle: ROLE.title, criteria: ROLE.criteria, candidateName: "", documents: [{ id: r.id, type: "resume", text: r.text }] });
    const out = await runTask<EvaluateOut>("evaluate", input, { store: memoryStore, breaker });
    const items = buildEvidenceItems(ROLE.criteria, out.criteria, input.sources);
    perResume.push({ id: r.id, mixedBangla: r.mixedBangla, statuses: Object.fromEntries(items.map((i) => [i.id, i.status])) });

    for (const m of out.criteria) {
      if (m.supported && m.quote) {
        quotes += 1;
        const src = input.sources.find((s) => s.id === m.sourceId);
        if (src && quoteInSource(m.quote, src.text)) quotesFound += 1;
      }
    }
    for (const it of items) {
      if (it.status === "SELF_REPORTED" && !quoteInSource(it.quote, input.sources.find((s) => s.id === it.sourceId)?.text)) shownSourcedNotFound += 1;
    }
    for (const c of ROLE.criteria) {
      total += 1;
      const supported = out.criteria.find((x) => x.id === c.id)?.supported ?? false;
      const designed = r.designed[c.id as keyof typeof r.designed];
      if (supported === designed) agreeDesigned += 1;
      const l = labels.find((x) => x.resume === r.id && x.criterion === c.id);
      if (l?.markerA !== null && l?.markerA !== undefined) { markedA += 1; if (supported === l.markerA) agreeA += 1; }
      if (l?.markerB !== null && l?.markerB !== undefined) { markedB += 1; if (supported === l.markerB) agreeB += 1; }
    }
  }

  const humanMarked = markedA === total && markedB === total;
  const agreement = humanMarked ? pct(agreeA + agreeB, markedA + markedB) : pct(agreeDesigned, total);
  const result = {
    eval: "evidence",
    date: new Date().toISOString().slice(0, 10),
    provider: process.env.AI_PROVIDER ?? "mock",
    model: modelFor("evaluate"),
    promptVersion: EVALUATE_PROMPT_VERSION,
    resumes: dataset.length,
    mixedBanglaResumes: dataset.filter((r) => r.mixedBangla).length,
    criteria: ROLE.criteria.length,
    labelSource: humanMarked ? "two human markers" : "designed labels (human marking not done yet)",
    metrics: {
      quotePrecision: pct(quotesFound, quotes),
      supportAgreement: agreement,
      fabricationRateBeforeCheck: pct(quotes - quotesFound, quotes),
      shownAsSourcedAfterCheckButNotFound: shownSourcedNotFound,
    },
    targets: { quotePrecision: 95, supportAgreement: 85, fabricationRateBeforeCheck: "under 5", shownAsSourcedAfterCheckButNotFound: 0 },
    counts: { quotes, quotesFound, judgements: total, markedA, markedB },
    pass: {
      quotePrecision: quotes === 0 ? null : quotesFound / quotes >= TARGETS.quotePrecision,
      supportAgreement: humanMarked ? (agreeA + agreeB) / (markedA + markedB) >= TARGETS.supportAgreement : null,
      fabricationRate: quotes === 0 ? null : (quotes - quotesFound) / quotes < TARGETS.fabricationRate,
      noneShownAsSourcedWrongly: shownSourcedNotFound === 0,
    },
    perResume,
  };

  console.log(`Evidence eval, ${result.provider} (${result.model}, ${result.promptVersion}), ${result.resumes} résumés, ${result.mixedBanglaResumes} mixed Bangla`);
  console.log(`  quote precision             ${result.metrics.quotePrecision ?? "n/a"} %   (target ≥ 95, ${quotesFound}/${quotes})`);
  console.log(`  support agreement           ${result.metrics.supportAgreement ?? "n/a"} %   (target ≥ 85, against ${result.labelSource})`);
  console.log(`  fabrication before check    ${result.metrics.fabricationRateBeforeCheck ?? "n/a"} %   (target < 5)`);
  console.log(`  shown as sourced, not found ${shownSourcedNotFound}       (must be 0)`);

  if (process.argv.includes("--write")) {
    const output = process.argv.find((a) => a.startsWith("--out-dir="))?.slice("--out-dir=".length);
    const file = writeEvalResult(path.resolve(output ?? path.join(here, "..", "results")), "evidence", result.date, result);
    console.log(`Wrote ${path.relative(process.cwd(), file)}`);
  }
  // The core guarantee never depends on the model: nothing unfound may be shown as sourced.
  if (shownSourcedNotFound > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
