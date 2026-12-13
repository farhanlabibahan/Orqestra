# Person B implementation checklist

Branch `dev/b-agents-ai` · Phases 1–5

**Current status.** Phase 0 and the inherited Phase 1 baseline are complete. Individual implementation checks are recorded below and in [B-DONE.md](B-DONE.md). Review the remaining release decisions after the checklist.

## How to use this checklist

1. Take the first unchecked item whose dependencies are ready. Keep the original B task ID in commits and the completion log.
2. Read the relevant guide bundled under `node_modules/next/dist/docs/` before writing code, as required by [AGENTS.md](AGENTS.md). Use the installed version’s conventions.
3. Run the relevant tests and verify the normal entry point. For a UI task, include the browser flow and its role checks. Record the commands and results in [B-DONE.md](B-DONE.md), then check off the item here. Record skipped checks or pending handoffs explicitly.
4. At each phase gate, review the branch diff for ownership, run typecheck and the applicable suites, and open the phase PR to `main` when its checks pass.

## Phase 1 · Verify the inherited foundations

- [x] **Baseline setup and smoke check.** Install the locked dependencies if needed, generate the Prisma client, and run `npm run typecheck` plus `npx vitest run src/server/ai src/server/agents src/lib/agent-spec.test.ts`. Confirm the mock handover request returns a validated spec. Log the results and address any failures under their original task ID.
- [x] **B-1 · Provider and contract checks.** Confirm mock, HTTP/Ollama, and Anthropic selection, per-task model configuration, schema checks for all three tasks, deterministic mock replies, and redaction that keeps candidate identity out of the evaluate payload. Confirm the `evaluate` and `draft-criteria` interfaces consumed by C.
- [x] **B-2 · Runtime checks.** Confirm timeout, one retry, the daily cap, the circuit breaker, and `AiUnavailable`. Verify the log stores task/model/timing/token/schema metadata and an input hash. The outage banner is tracked under B-8.
- [x] **B-3 · Prompt checks.** Confirm `evaluate-v1`, `compile-agent-v1`, and `draft-criteria-v1`, including the compiler’s handover, pending-leave, and partial-refusal examples. Preserve the prompt version across the C handoff and B-7 version history.
- [x] **B-4 · Catalog checks.** Confirm the closed spec, catalog-only fields and operators, values and tokens, valid department scope and recipients, and tests excluding sensitive fields. Check that the catalog summary omits internal database paths.
- [x] **B-5 · Compiler checks.** Confirm 10–600 character requests, plain validation errors, at most two repair rounds, safe refusal, and zero version writes on compilation failure.

## Phase 2 · Execute, review, and integrate

### B-6 · Executor and scheduler · M7, FR-M7-25–33

- [x] **B-6.1 · Query builder.** Map validated catalog conditions to Prisma filters, including local-date and working-day operators. Use A’s policy, holiday, and working-day helpers. Verify representative filters against the seeded records.
- [x] **B-6.2 · Dry run.** Return counts, recipients, and rendered messages for up to 10 sample records. Resolve recipients using the catalog, including the Admin fallback for a missing manager. Render only allowed display tokens. Store a dry-run `AgentRun` and create zero proposals. Coordinate the Studio sequence with B-7/B-8 so the recorded run can be tied to the reviewed version.
- [x] **B-6.3 · Real run.** Require the stored published version. Create proposals using the version, subject, and organisation-local date dedupe key. Enforce the per-run and daily limits, record overflow, and persist a failed run after two failed attempts. Restrict executor writes to `AgentRun` and `AgentProposal`.
- [x] **B-6.4 · Scheduler.** Run published versions due in the organisation’s time zone, respect weekends and pauses, skip versions already run successfully that local day, and stop at 20 agents or 50 seconds. Cover repeat ticks, time boundaries, failures, and caps in tests.

### B-7 · Versions and approval · M7, FR-M7-34–37

- [x] **B-7.1 · Draft and version history.** Persist the builder’s request, assumptions, and prompt version. Add a new numbered version for edits and keep published versions immutable. Record successful dry runs against the exact version being reviewed.
- [x] **B-7.2 · Review controls.** Enforce Owner/Admin authorization in the server action. Reject self-approval and approvals without a successful dry run in the last 24 hours. Support rejection with a note. On publish, store the reviewer and time and emit `agent.published`.
- [x] **B-7.3 · Pause and resume.** Preserve existing proposals while pausing schedules. Test self-approval, stale or failed dry runs, published-version immutability, and paused execution.

### B-8 · Agent Studio and Inbox · M7, FR-M7-17–24

- [x] **B-8.1 · Agents list.** Show name, status, last run, accepted/dismissed counts, and authorized pause/resume actions. Include empty and failed-run states.
- [x] **B-8.2 · Studio.** Add the request field, three example requests, compile action, plain-language errors, and deterministic `renderSpec(spec)`. Show assumptions and unsupported parts above the description. Add the dry-run counts and sample and a submit-for-review action.
- [x] **B-8.3 · Review.** Add `/agents/review/[versionId]` with the same explanation and dry-run sample, the previous-version diff, and the publish/reject actions. Show the reason beside the disabled Publish button for the author.
- [x] **B-8.4 · Inbox.** Show proposals addressed to the signed-in user, the person concerned, and the agent name and version. Accept opens the authorized source record. Dismiss records one of the five PRD reasons and supports a free-text note. Verify another user cannot see or decide the proposal.
- [x] **B-8.5 · Browser integration.** Verify describe → compile → dry run → review → publish as a second admin → run → Inbox. Exercise rejected, empty, pending, and unavailable/capped states. Show the AI-unavailable banner and available manual actions. Published rules remain runnable without the model.

### B-9 · Built-in agents, briefing, and cron · M8

- [x] **B-9.1 · Seed built-ins.** Seed the published late-arrival note for weekdays at 11:00 and pending-leave chaser for weekdays at 10:00. Keep seeding repeatable, allow pause/copy, and reject direct edits. The demo handover checker is created live.
- [x] **B-9.2 · Weekly briefing.** Send Owners attendance rate, late count, pending leave, open exit tasks, and stuck applications. Run after 08:00 on Sunday in each Owner’s zone, falling back to the organisation zone. Verify that repeat checks send once per Owner per week. Use the agreed stage-age rule and record any dependency on OQ-06.
- [x] **B-9.3 · Cron.** Verify the authenticated route calls `runDueAgents()`, `sendWeeklyBriefing()`, and A’s `runRetention()`. The route is wired on the baseline, while the B runtime functions and A’s retention implementation are stubs there. Coordinate ownership before touching the route itself because its source comment and the task distribution differ.

### B-10 · Compiler evaluation dataset and runner · B’s portion of M11

- [x] **B-10.1 · Dataset.** Add `evals/compile/cases.jsonl` with 30 supported requests including mixed Bangla-English, 15 ambiguous requests, and 15 unsupported or unsafe requests. Store each request, expected spec or rejection, and notes. Use the three compile fixtures as the first three cases.
- [x] **B-10.2 · Runner.** Add provider selection, metrics, and dated JSON output. Compare source, trigger, conditions, and output kind for semantic match. Compare matched seeded record IDs with handwritten reference queries for dry-run equivalence. Coordinate the npm script with A and CI verification with C.

**Phase 2 gate.** Complete the two-admin browser flow and verify an addressed proposal reaches the Inbox.

## Phase 3 · Measure and rehearse

- [x] **B-11.1 · Compile evaluation results.** Run mock and real-provider evaluations and record the provider, run date, denominators, failures, and metrics in `evals/results/compile-<date>.json` and `docs/results/compile.md`. Preserve both runs. Targets are at least 90% valid specs, at least 80% semantic match, 100% safe rejection, and 100% dry-run equivalence for matched seeded cases. Record a missed threshold and use the failure cases to refine the prompts or catalog summary. Give A the measured results for the README.
- [x] **B-11.2 · Test evidence.** Add `e2e/agent-studio.spec.ts` for the two-session demo. Verify catalog-only reads, restricted executor writes, rejection of unpublished execution, idempotency, two-person review, limits, paused execution, compiler payload privacy, and sensitive-field exclusion across the relevant suites.
- [x] **B-12 · Demo beat A.** Seed the demo and rehearse with two admin profiles. Compile the handover request, show the two matching handovers, publish as the other admin, run the published version, and show the Inbox proposals. Record both rehearsal outcomes and the provider used.

**Phase 3 gate.** Compiler result files and summary agree, the end-to-end test is green, and the demo runs twice without edits.

## Phase 4 · API, webhooks, and imports

### B-13 · API and webhooks · M18

- [x] **B-13.1 · API keys.** Build Owner/Admin key creation. Show the generated key once and store its SHA-256 hash, display prefix, and scopes. Test missing, invalid, and insufficient-scope keys and verify secrets stay out of responses after creation.
- [x] **B-13.2 · Resource routes and OpenAPI.** Implement read-only `/api/v1` endpoints and enforce the appropriate scope on each resource: `employees:read`, `leave:read`, `hiring:read`, `agents:read`, `exit:read`, and `events:read`. Omit leave reason text, support an events cursor, and serve OpenAPI 3 at `/api/v1/openapi.json` without a scope requirement.
- [x] **B-13.3 · Webhook delivery.** Coordinate the A-owned event hook and stub with A. Sign the timestamp and exact body using HMAC-SHA256 in `X-Orqestra-Signature`. Document the receiver’s five-minute replay window. Persist delivery state and retry after 1 min, 5 min, 30 min, 2 hr, and 12 hr. Expose terminal failures and test that failed delivery does not block or fail the source action.

### B-14 · CSV import · M21

- [x] **B-14.1 · Parse and preview.** Validate both PRD templates, reject missing emails and invalid ISO dates, resolve the referenced records, and preview create/update/reject counts with a downloadable row-error CSV. Verify preview writes zero rows.
- [x] **B-14.2 · Apply and verify.** Confirm transaction participation with A’s employee helpers and C’s candidate/application helpers before wiring writes. Apply a confirmed import transactionally, including the supported update paths. Test rollback, repeat submissions, and both CSV entry points. Agree the UI entry point with A if an employee page needs a link.

**Phase 4 gate.** M18 scope and webhook acceptance checks pass and both M21 import flows pass preview and apply tests.

## Phase 5 · Impact, Bangla, and hardening

### B-15 · Impact and bottleneck reporting · M19

- [x] **B-15.1 · Impact data and CSV.** Compute KPIs 2–8 from source data: attendance accuracy, leave decision time, candidate first-response time, handover completion, stuck-item age, evidence coverage, and proposal usefulness. Label KPI 1 and baselines as self-reported. Verify the CSV matches the selected report data and missing data has a readable state.
- [x] **B-15.2 · Stage-age findings.** Confirm OQ-06 thresholds with the team. Implement and test findings for applications beyond the applicable stage threshold, including the boundary and resolved states. Align the weekly briefing’s stuck-application count with the same rule.
- [x] **B-15.3 · Bangla and accessibility.** Add B’s strings in `en.agents.json` and `bn.agents.json` through A’s translation helper. Check Bangla wrapping and labels, keyboard navigation, focus visibility, contrast, and reduced motion on B-owned screens. Coordinate the shared axe suite with A.
- [x] **Phase 5 gate · B acceptance.** Confirm M19 data, export and findings, and run the relevant regression checks for the earlier B phases. Record the final results and fixes during the team’s hardening window.

## UI and UX acceptance

- **Shared shell.** Follow [design.md](design.md), the existing aqua palette, and the shared controls in `src/components/ui/`. Build B-specific UI in `src/components/agents/` and B-owned routes. Use the existing component patterns for links, status, tables, and error feedback.
- **Studio.** Use the Describe, Dry run, Review, and Published steps. At expanded widths put the request on the left and the plain-language summary on the right with the sample table below. Stack the columns at medium and compact widths. Label model-written content “AI-assisted” and show a visible reason when approval is disabled.
- **Inbox.** Make the originating rule, source record, status, recipient, and next action easy to find. Keep Accept and Dismiss available to keyboard and touch users. Dismissal reasons are Not relevant, Already handled, Wrong person, Too frequent, and Other.
- **Import and impact.** In import, lead with the preview counts and row errors, then provide the confirmation action. In impact, show measurement labels, the period, and denominators where needed to interpret the figure, with a clearly labeled CSV download. Use readable empty and error states.
- **Interaction checks.** Use sentence case, visible labels and focus, text plus an icon for status, and the existing motion tokens with reduced-motion support. Check keyboard-only, compact, and expanded layouts. Keep errors next to the action that failed and use the organisation’s time zone for dates.

## Ownership and open handoffs

| Owner | What B needs |
|---|---|
| A | HR policy and calendar helpers for B-6, an operational retention hook for B-9, shared package script for B-10, the event/webhook integration point for B-13, and employee write helpers that can join a transaction for B-14. A also owns schema, dependencies, environment settings, layout, global tokens, navigation, and shared UI. |
| C | Confirm `evaluate` and `draft-criteria` consumers, the compiler eval CI step, hiring readers and stage data for B-9/B-15, and candidate/application write contracts for B-14. |
| Team | Real-provider and task model choices for B-11 (OQ-03), per-stage thresholds for B-9/B-15 (OQ-06), and alignment on the cron route’s ownership comment. |

### Remaining release decisions

- **Compiler quality.** Use [the measured compiler results](docs/results/compile.md) to compare production model candidates and check the release targets. The mock remains the offline demo provider.
- **Production stage thresholds.** Set `AGENT_STAGE_AGE_DAYS` to a JSON object keyed by `APPLIED`, `SCREEN`, `INTERVIEW`, or `OFFER`, with the team's approved whole-day values. An omitted stage has no stage-age rule.
- **Shared wiring.** A owns the npm `eval:compile` alias, the standalone demo seed hook and two-handover demo scenario, and the retention implementation. The branch runner is available directly via `node --import tsx evals/compile/run.ts --provider=mock`.

Primary references: [task distribution](task_distribution%20and%20phase.md), [PRD](PRD.md), [design system](design.md), [build plan](Orqestra%20Build-From-Scratch%20Plan.pdf), and [product plan](Orqestra-HR-Product-Plan.docx).
