# Person B, Phase 1: AI layer and Agent Compiler foundations

Tasks B-1 to B-5. All logic is tested without a database or network (`npx vitest run src/server/ai src/server/agents src/lib/agent-spec`).

## What exists

| Area | Files |
|---|---|
| Provider interface and providers | `src/server/ai/providers/{types,mock,http,anthropic,index,fixtures}.ts` |
| Contracts (Zod) | `src/server/ai/schemas.ts` (`EvaluateIn/Out`, `DraftCriteriaIn/Out`, `CompileIn/Out`) |
| Runtime | `src/server/ai/client.ts` (`runTask`, `AiUnavailable`, breaker, cap, timeout, retry), `log.ts` (log + budget store) |
| Prompts | `src/server/ai/prompts/{evaluate-v1,compile-agent-v1,draft-criteria-v1,index}.ts` |
| Redaction | `src/server/ai/redact.ts`, `evaluate-input.ts` (`buildEvaluateInput`) |
| Spec | `src/lib/agent-spec.ts` (closed, strict, weekday rule, no links or outside addresses) |
| Catalog | `src/server/agents/catalog.ts` (`CATALOG`, `catalogSummary`, `validateAgainstCatalog`, `checkSpec`), `recipients.ts` |
| Compiler | `src/server/agents/compile.ts` (`compileAgent`) |

## Environment (read lazily from `process.env`)

`AI_PROVIDER` mock (default) | http | anthropic | ollama. `AI_SERVICE_URL`, `AI_SERVICE_TOKEN`, `AI_TIMEOUT_MS` (default 20000),
`AI_MODEL_COMPILE`, `AI_MODEL_EVALUATE`, `AI_MODEL_CRITERIA`. Extra, optional: `AI_MAX_TOKENS` (anthropic, default 4096).
The mock needs none. Real providers throw (and so end as `AiUnavailable`) when their model variable is unset; no model name is hard-coded.
Ollama is the http provider with `AI_SERVICE_URL` defaulting to `http://localhost:11434/v1`.

## runTask

```ts
import { runTask, AiUnavailable } from "@/server/ai/client";
import type { EvaluateIn, EvaluateOut } from "@/server/ai/schemas";
import { buildEvaluateInput } from "@/server/ai/evaluate-input";

const input = buildEvaluateInput({ jobTitle, criteria, candidateName, documents }); // redacts text, no identity fields
try {
  const out = await runTask<EvaluateOut>("evaluate", input);
} catch (e) {
  if (e instanceof AiUnavailable) { /* show the manual path */ } else throw e;
}
```

Order: validate input (a bad request throws `ZodError`, a caller bug) -> daily cap -> breaker -> two attempts, each with a timeout -> reply parsed (fences stripped) and checked with the task's Zod schema -> one `AiCallLog` row.
- Cap: `AiCallLog` rows since local midnight (policy timezone) must be below `OrgPolicy.aiDailyCallCap` (default 200).
- Breaker: 5 failed attempts within 60 s open it for 60 s (counted per failed attempt, as in the Plan code). `isBreakerOpen()` is exported for the banner.
- Log: task, model, latency, tokens, schemaOk, `sha256(JSON.stringify(input))`, short error text. Never the input.
- Third parameter `RunDeps` (provider, store, breaker, env, now) is for tests only.
- Prompt versions: `PROMPTS[task].version` or `promptVersionFor(task)` from `@/server/ai/prompts` (store it on `AiEvaluation.promptVersion` / `AgentVersion`).

## compileAgent

```ts
import { compileAgent } from "@/server/agents/compile";
const r = await compileAgent("Warn me about handovers nobody accepted");
// r.ok ? { spec, assumptions, unsupported, promptVersion } : { errors, assumptions, unsupported }
```

Request 10 to 600 characters (otherwise `ok:false`, no model call). At most 3 `compile-agent` calls; repair rounds feed the validator messages back as `errors`. A null spec returns `ok:false` with the model's `unsupported`. Nothing is written to any table by `compileAgent`; it can still throw `AiUnavailable` (catch it in the page). Department ids are loaded from the database only when the spec names departments.

## Mock behaviour

- compile-agent: pay/salary/wage words or an outside email -> `spec: null` with a reason; then `handover` -> handover checker; `late` -> late-arrival; `pending` + `leave` -> leave chaser; else null.
- evaluate: supported when the first three words of the label occur (punctuation-tolerant) in a source; quote is the 120-character window, a verbatim substring; else `supported:false`.
- draft-criteria: five fixed neutral criteria (job title in the first).

## Notes for others

- The third worked example in the compile prompt shows a *partly refused* request (late spec plus `unsupported`); the mock returns `spec: null` for pay requests as AI-07 says.
- `emit('agent.compiled', ...)` is not called inside `compileAgent` (it has no actor); the Studio server action should emit it after a successful compile.
- `src/messages/*.agents.json` and `evals/compile/*` were not touched in Phase 1.
