# Orqestra: Build Phases and Task Distribution for Three People

Source: the Orqestra Build-From-Scratch Plan (modules M1 to M22, efforts, schedule) and PRD.md. Effort days are the Plan's planning estimates. Person names are TBD, so the three people are called A, B and C.

The A/B/C split is **code ownership**, not product access. Use the [three-role access architecture](docs/access-architecture.md) for new access work. It supersedes role assumptions in the phase tables; in particular, agent publication must use an independent **Super Admin** approver, not an HR Admin. A owns the shared policy and migration, while B and C consume it for agents and hiring respectively.

## 1. How the split avoids conflicts

Three rules make the three branches independent.

1. Every module (M1 to M22) is assigned to exactly one person. Section 5 proves it with a table that lists each module once.
2. Every folder and file has exactly one owner (section 3). A person only edits files they own. Anything shared is created once, in Phase 0, by Person A, and is frozen afterwards.
3. People talk to each other only through exported functions and database tables whose signatures are fixed in Phase 0 (section 4). Nobody edits another person's file to "just fix it"; they message the owner.

Branches (long-lived, one per person, all created from the `skeleton-v1` tag):

| Person | Branch | Role |
|---|---|---|
| A | `dev/a-core-hr` | Core platform, HR modules, data rights, language and access, identity |
| B | `dev/b-agents-ai` | AI layer, Agent Compiler and Studio, built-in agents, API, impact, import |
| C | `dev/c-hiring-evidence` | Hiring, evidence-checked review, evaluation and ethics, pipeline, offers, portal, shipping |

Merge routine: each person opens a pull request to `main` at the end of every phase gate (and may merge earlier when a module is done). Rebase on `main` each morning. Because no two branches touch the same file, the rebase has nothing to conflict on. `main` requires green CI.

### Load check (Plan person-days)

| | Tier 1 | Tier 2 | Total |
|---|---|---|---|
| Person A | 14 | 8 | 22 |
| Person B | 13 | 10 | 23 |
| Person C | 12 | 13 | 25 |
| All | 39 | 31 | 70 |

Capacity note (calculation from the Plan's own assumptions). The Plan assumed four builders at about 70 percent productive time and says to extend the days in proportion with fewer people (Plan p.61). Three people at 70 percent for 14 working days give about 29 person-days, against 39 days of Tier 1 work. At that rate Tier 1 takes about 19 working days, not 14. The phase windows below use the Plan's 14-day numbering; if the deadline is fixed at 14 days, apply the cut lines in section 8 early.

## 2. Phases

| Phase | Name | Plan days | Goal | Gate to leave the phase |
|---|---|---|---|---|
| 0 | Skeleton freeze | Day 1 | One person builds every shared file so the others can branch | Tag `skeleton-v1`; app starts; `npm test` runs; owner can reach `/setup` |
| 1 | Parallel foundations | Days 2 to 6 | Each person builds the base of their own area | Owner signs in; check-in works for 40 seeded employees; handover agent compiles with the mock; a job and consented application can be created |
| 2 | Integrate the demo flows | Days 7 to 11 | Agent Studio end to end, evidence review end to end, remaining HR modules | Browser flow: describe, dry run, second admin publishes, proposals in inbox; evidence page shows "4 of 6 sourced" |
| 3 | Prove it and ship | Days 12 to 14 | Measured results, deploy, rehearsal | Deploy doc followed once by a second person; evaluation result files exist; demo runs twice without edits. Demo slice complete |
| 4 | Full build, first half | Weeks 3 to 4 | Careers page, pipeline, offers, portal, data rights, API, import | Each Tier 2 module meets its acceptance row |
| 5 | Full build, second half and hardening | Weeks 5 to 6 | Impact page, Bangla, accessibility, OIDC, calendar, load-test rerun, pilot go-live | Feature freeze at the start of day 4 of week 6; the rest is fixes |

## 3. File and folder ownership

Phase 0 creates every item marked "A, Phase 0". After the `skeleton-v1` tag, ownership is as below.

| Path | Owner | Notes |
|---|---|---|
| `package.json`, `package-lock.json`, `tsconfig`, `next.config.ts`, `prisma/schema.prisma`, `prisma/migrations/*` | A | Complete schema (Plan section 4, with `late` on Attendance and the LoginToken model) and all dependencies are installed in Phase 0. Later additive schema changes or new dependencies go through A, who commits them to `main` as a small separate pull request within a day |
| `src/env.ts`, `.env.example` | A | All variables from Plan Appendix A in Phase 0, with `AI_PROVIDER` as `mock\|http\|anthropic\|ollama` |
| `src/server/db.ts`, `auth.ts`, `guard.ts`, `events.ts`, `src/lib/roles.ts` | A | Frozen interface after Phase 0 |
| `src/app/layout`, navigation, `(auth)/`, `/setup`, dashboard, employees, attendance, leave, exit, settings, audit pages | A | Navigation lists every route from Phase 0 with "coming soon" stubs, so nobody edits the nav |
| `src/lib/hr-policy.ts`, `src/server/hr/*`, `src/server/rights/*`, `src/app/api/health`, `api/exit`, `api/rights` | A | |
| `src/components/ui/*` (shared primitives), `src/components/hr/*` | A | Others add components only inside their own folders |
| `src/messages/*` | See rule | Messages are split per owner: `en.core.json`, `en.agents.json`, `en.hiring.json` (and the same for `bn`). The `t(key)` helper (A) merges them. This is a small deviation from the Plan's single `en.json` and `bn.json`, made so no file is shared |
| `src/lib/agent-spec.ts`, `src/server/agents/*`, `src/server/ai/*` (providers, schemas, prompts, redact, client, log) | B | |
| `src/app/(app)/agents/*`, `inbox`, `reports/*`, `api/agents`, `api/v1/*`, `api/cron/agents` | B | `api/cron/agents` calls three functions owned by different people (section 4) |
| `src/components/agents/*` | B | |
| `src/server/hiring/*`, `src/server/evidence.ts`, `src/server/chunks.ts`, `src/lib/evidence-normalise.ts` | C | |
| `src/app/(app)/hiring/*`, `(public)/careers`, `portal`, `api/evaluations`, `docs/model-card` | C | |
| `src/components/hiring/*`, `src/content/consent.*.md` | C | |
| `evals/compile/*` | B | |
| `evals/evidence/*`, `evals/bias/*` | C | |
| `evals/results/*` | B and C | Files are named by eval (`compile-<date>.json`, `evidence-<date>.json`, `bias-<date>.json`), so each file has one writer |
| `prisma/seed.ts` | A | Index only; it imports the three files below |
| `prisma/seed/hr.ts` | A | Organisation, users, departments, leave types, holidays, attendance, leave, exit scenario |
| `prisma/seed/agents.ts` | B | Built-in published agents |
| `prisma/seed/hiring.ts`, `prisma/fixtures/resumes/*` | C | Job, criteria, 8 resumes, stored NEEDS_VERIFICATION fixture |
| `.github/workflows/ci.yml`, `Dockerfile`, `deploy/*`, `loadtest/*`, `docs/deploy.md`, `docs/scale.md` | C | A writes a minimal CI file in Phase 0; C owns it afterwards |
| Tests | Owner of the file under test | `e2e/agent-studio.spec.ts` is B; `e2e/hiring.spec.ts` is C; `e2e/a11y.spec.ts` and HR e2e specs are A |
| `README.md` | A | Others write their result tables and notes to `docs/results/<name>.md`; A assembles the README on day 14. This replaces the Plan's "paste into the README" so there is one writer |
| `LICENSE` | C | Choice is TBD (Plan says AGPL-3.0, confirm with the team) |

## 4. Interfaces fixed in Phase 0

Phase 0 creates each function below as a typed stub in the owner's folder. The owner replaces the body; the signature does not change without telling the consumer.

| Provider | Consumer | Interface | Needed by |
|---|---|---|---|
| A | all | `requireRole(...roles)`, `emit(actorId, verb, subjectType, subjectId, meta)`, `db`, `env` | Day 2 (Phase 0) |
| A | B | `getPolicy()`, `getHolidaySet()`, `addWorkingDays(...)`, `isLate(...)` | Day 4 (A delivers `hr-policy.ts` first among its Phase 1 tasks) |
| B | C | `runTask('evaluate', input)`, `redact(text, candidateName)`, `EvaluateIn`/`EvaluateOut`, `AiUnavailable`, prompt `evaluate-v1`, mock behaviour for evaluate | Day 6 (B delivers provider, mock, schemas, redact before the compiler) |
| B | C | `runTask('draft-criteria', input)` | Day 9 |
| C | B | Database tables `Application`, `Document`, `AiEvaluation` only (B reads, never writes) | none; tables exist from Phase 0 |
| A | B | `createEmployee(...)` | Week 4, for the importer (M21) |
| C | B | `upsertCandidate(...)`, `createApplication(...)` | Week 4, for the importer (M21) |
| A | C | `startAnonymisation(applicationId)`, `exportApplicationData(applicationId)` | Week 4, for the portal (M16) |
| A | C | Route `/employees/new?prefill=<params>` accepting name, email, title | Week 4, for offer acceptance (M15) |
| A | B | `runRetention()` | Week 4, called by the cron route |

The cron route `api/cron/agents` is created by A in Phase 0 as a stub that calls three stubs (`runDueAgents()`, `sendWeeklyBriefing()`, `runRetention()`), then owned by B. B's two functions are B's own; A's `runRetention()` is imported, not edited.

## 5. Module ownership table (each module appears once)

| Module | Owner | Days | Tier |
|---|---|---|---|
| M1 Foundations | A | 4 | 1 |
| M2 Employees | A | 2 | 1 |
| M3 Attendance | A | 2 | 1 |
| M4 Leave | A | 3 | 1 |
| M5 Exit workspace | A | 3 | 1 |
| M6 AI layer | B | 3 | 1 |
| M7 Agent Compiler and Studio | B | 7 | 1 |
| M8 Built-in agents | B | 2 | 1 |
| M9 Hiring lite | C | 4 | 1 |
| M10 Evidence-checked review | C | 3 | 1 |
| M11 Evaluation and ethics | Split by sub-task, see below | 4 | 1 |
| M12 Ship | C | 2 | 1 |
| M13 Careers page | C | 2 | 2 |
| M14 Pipeline | C | 5 | 2 |
| M15 Offers | C | 3 | 2 |
| M16 Candidate portal | C | 3 | 2 |
| M17 Data rights | A | 3 | 2 |
| M18 API and webhooks | B | 4 | 2 |
| M19 Impact and bottlenecks | B | 3 | 2 |
| M20 Language and access | A | 3 | 2 |
| M21 Import | B | 3 | 2 |
| M22 Identity and calendar | A | 2 | 2 |

M11 is the only split module, and its parts do not overlap: the compiler evaluation set (1 day, folder `evals/compile`) is B's; the evidence evaluation, the bias test, the model card page and the compliance page (3 days, folders `evals/evidence`, `evals/bias`, `docs/model-card`) are C's. The Plan's tests that belong to a module are done by that module's owner.

## 6. Tasks by person and phase

IDs: A-n, B-n, C-n. Each task names its Plan module and the PRD requirements it satisfies. Days are the Plan's estimates, divided only where a module spans phases (the split is mine and sums to the Plan's total).

### Phase 0: Skeleton freeze (Day 1)

| ID | Person | Task | Output |
|---|---|---|---|
| A-0 | A | Scaffold the Next.js app, install all dependencies, write the complete Prisma schema and the raw SQL search-index migration, `env.ts`, `.env.example`, `db`, `auth` skeleton, `guard`, `events`, `roles`, navigation with stubbed pages in every owner's folder, typed stubs for the interfaces in section 4, `seed.ts` index with three empty seed files, split message files, a minimal CI file (typecheck, test) | Tag `skeleton-v1` on `main` |
| B-0 | B | While A works: get model access (API key with a spending limit, or Ollama with a model installed); draft the three prompt texts and the three worked examples on paper; decide the list of 60 compiler evaluation cases. No repository edits | Keys ready; case list drafted |
| C-0 | C | While A works: create the repository with protected `main`; choose the licence with the team; list five candidate firms and five NRB-linked organisations; decide how the 30 evaluation resumes are produced; set up an SMTP account | Day 0 checklist done |

### Phase 1: Parallel foundations (Days 2 to 6)

| ID | Person | Task | Module, PRD ref | Days |
|---|---|---|---|---|
| A-1 | A | `hr-policy.ts` with its five required tests; policy getters. Deliver first, B needs it | M1, FR-M3-08 | 1 |
| A-2 | A | Sign-in, `/setup`, invite and reset tokens, throttle, deactivate, settings and audit pages, roles matrix enforced | M1, FR-M1-01 to -07, -11 | 3 |
| A-3 | A | Employees: create, update (loop check), list, pages | M2, FR-M2-01 to -05 | 2 |
| A-4 | A | Attendance: check-in, check-out, late flag, day and month views | M3, FR-M3-01 to -07 | 2 |
| A-5 | A | `prisma/seed/hr.ts` including the handover scenario seed (Plan says write it on days 1 to 2) | M1, FR-M1-10 | 1 (inside M1's 4 days) |
| B-1 | B | Provider interface, mock provider (all three tasks), http provider, anthropic adapter if Claude is chosen, Zod contracts, redaction with its test. Deliver first, C needs it | M6, AI-03 to -12 | 2 |
| B-2 | B | `runTask`: timeout, one retry, circuit breaker, daily cap, `AiCallLog`, `AiUnavailable` | M6, AI-20 to -23 | 1 |
| B-3 | B | Prompt files `evaluate-v1`, `compile-agent-v1`, `draft-criteria-v1` with the three worked examples | M6, AI-19 | included in B-1 and B-2 |
| B-4 | B | Agent spec schema, catalog, `catalogSummary`, `validateAgainstCatalog`, catalog exclusion test | M7, FR-M7-01 to -11, -13 | 3 |
| B-5 | B | `compileAgent` with the repair loop and its tests | M7, FR-M7-12, -14 to -16 | 1 |
| C-1 | C | Jobs and criteria with protected-term guard; application intake form (admin creates); consent notice files and ConsentRecord; upload checks | M9, FR-M9-01 to -07, -11 | 3 |
| C-2 | C | Resume text extraction (PDF, DOCX), chunking, text-failure path, stage list | M9, FR-M9-08 to -10 | 1 |
| C-3 | C | Docker Compose, Dockerfile, CI completed (typecheck, test, mock compile eval, e2e, Docker build), `.env.example` check | M12, FR-M12-01, -03 | 1 |
| C-4 | C | Fixture resumes (8, English and mixed Bangla) and `prisma/seed/hiring.ts` | M9 and M10 support, Plan Appendix D | 1 (inside M9 and M10) |

Gate 1 (end of Phase 1): each person opens a pull request; merge order does not matter because files are disjoint. Check: owner can sign in; check-in works for the 40 seeded employees; the handover agent compiles with the mock; a job and a consented application with extracted text exist.

### Phase 2: Integrate the demo flows (Days 7 to 11)

| ID | Person | Task | Module, PRD ref | Days |
|---|---|---|---|---|
| A-6 | A | Leave: request rules, decision, balance, pages, team calendar | M4, FR-M4-01 to -07 | 3 |
| A-7 | A | Exit workspace: open case, template tasks, successor, accept, close, pages, 5-working-day warning | M5, FR-M5-01 to -07 | 3 |
| A-8 | A | Integration tests for roles (leave, exit, offers placeholder), two-session leave-reason test | M1 to M5, FR-GLOBAL-01 | within the above |
| B-6 | B | Executor: filter builder from the catalog, dry run, real run, idempotency, caps, failure handling, scheduler `runDueAgents()` | M7, FR-M7-25 to -33 | 2 |
| B-7 | B | Publish rule (different admin, dry run in 24 hours), versions, pause | M7, FR-M7-34 to -37 | 1 |
| B-8 | B | Studio screens: list, describe, plain-words `renderSpec`, dry-run view, review and publish, inbox with dismissal reasons | M7, FR-M7-17 to -24 | 2 |
| B-9 | B | Built-in agents (late-arrival note, pending leave chaser), `sendWeeklyBriefing()`, cron route, `prisma/seed/agents.ts` | M8, FR-M8-01 to -06 | 2 |
| B-10 | B | Compiler evaluation set (60 cases) and `eval:compile` runner | M11 (part), FR-M11-01, -02 | 1 |
| C-5 | C | `evaluateApplication`, quote check and normaliser with tests, `verifyCriterion`, status derivation | M10, FR-M10-01 to -07 | 2 |
| C-6 | C | Candidate page: evidence statuses with word and icon, "4 of 6 sourced", source-passage opening, questions list, stored fixture for NEEDS_VERIFICATION | M10, FR-M10-08 to -14 | 1 |
| C-7 | C | Evidence evaluation set (30 resumes, two markers) and runner | M11 (part), FR-M11-03 | 1 |
| C-8 | C | `api/evaluations`, `draft-criteria` button in the job editor using B's `runTask` with the manual fallback | M9, FR-M9-02, AI-21 | included in M9 |

Gate 2 (end of Phase 2): browser flow works (describe, dry run, second admin publishes, run, proposals in the inbox); evidence page shows "4 of 6 sourced" with one amber item; leave and exit acceptance rows pass.

### Phase 3: Prove it and ship (Days 12 to 14)

| ID | Person | Task | Module, PRD ref | Days |
|---|---|---|---|---|
| A-9 | A | `/api/health` route, accessibility fixes on A's pages, `e2e/a11y.spec.ts` (five pages), README assembly from `docs/results/*.md`, final seed check | M1, M20 prep, FR-M20-04 | within M1 |
| A-10 | A | Rehearse; own the HR parts of the demo (check-in, leave, exit) | Demo | none extra |
| B-11 | B | Run `eval:compile` against the real provider and the mock; write `compile-<date>.json` and `docs/results/compile.md`; end-to-end test `agent-studio.spec.ts`; safety-property tests (Plan section 8.15) | M11 (part), M7, AI-25 | within M7 and M11 |
| B-12 | B | Rehearse; own demo beat A (Agent Compiler) | Demo | none extra |
| C-9 | C | Bias test on 20 resumes with variants, redaction on and off; fails the build below 95 percent; `bias-<date>.json` | M11 (part), FR-M11-04, -05 | 2 |
| C-10 | C | Model card page, compliance page, `docs/results/evidence.md` and `bias.md` | M11 (part), FR-M11-06, -07 | 1 |
| C-11 | C | Health route is A's; C runs the load test `loadtest/checkin.js`, backup script, `docs/deploy.md` followed once by a second person on a clean machine, `docs/scale.md` | M12, FR-M12-02 to -06 | 2 |
| C-12 | C | `e2e/hiring.spec.ts`; rehearse; own demo beats B and the proof tab | Demo | within M10 |

Gate 3 (end of Phase 3, demo slice complete): three result files exist and match the README; deploy doc followed once; demo runs twice without edits. The health route `/api/health` is A's (finished in A-9); C only uses it in the deploy test.

### Phase 4: Full build, first half (Weeks 3 to 4)

| ID | Person | Task | Module, PRD ref | Days |
|---|---|---|---|---|
| A-11 | A | Data rights: export bundle, anonymise function, retention job `runRetention()`, withdrawal-consent hook, exposes `startAnonymisation` and `exportApplicationData` first | M17, FR-M17-01 to -04 | 3 |
| B-13 | B | API: `api/v1` read routes, hashed keys with scopes, signed webhooks with the retry schedule, OpenAPI file | M18, FR-M18-01 to -06 | 4 |
| B-14 | B | CSV import for employees and candidates, with dry run; calls A's `createEmployee` and C's `upsertCandidate` and `createApplication` | M21, FR-M21-01 to -03 | 3 |
| C-13 | C | Careers page and public application form with honeypot and rate limit | M13, FR-M13-01 to -03 | 2 |
| C-14 | C | Pipeline: `moveStage`, scorecards, interview scheduling (ics link added in M22), interviewer load, kanban with evidence coverage and no model percentage | M14, FR-M14-01 to -05 | 5 |
| C-15 | C | Offers: create, submit, approvals, manual sent and decision, accept opens A's prefilled new-employee route | M15, FR-M15-01 to -05 | 3 |
| C-16 | C | Candidate portal: magic link, stage view, withdraw (calls A's `startAnonymisation`), data copy (calls A's export), stage emails | M16, FR-M16-01 to -05 | 3 |

Dependency order inside Phase 4: A-11 exposes its two functions in week 3, so C-16 can wire them in week 4. B-14 starts after A's `createEmployee` (already in Phase 1) and C's `upsertCandidate` and `createApplication` (already in Phase 1) exist, so it has no new wait.

Gate 4: each Tier 2 acceptance row in PRD section 5 passes for modules M13 to M18 and M21; the anonymise path is tested on a copy of the demo data.

### Phase 5: Full build, second half and hardening (Weeks 5 to 6)

| ID | Person | Task | Module, PRD ref | Days |
|---|---|---|---|---|
| A-12 | A | Bangla: `t(key)` helper with merged message files, Noto Sans Bengali, translations for A's pages (check-in, leave, exit); accessibility audit in CI (keyboard, focus, contrast, labels) | M20, FR-M20-01 to -04 | 3 |
| A-13 | A | OIDC sign-in with Auth.js adapter tables, `.ics` feed for approved leave and interviews | M22, FR-M22-01, -02 | 2 |
| B-15 | B | Impact page `/reports/impact` (KPIs 2 to 8, CSV), stage-age bottleneck rules that raise findings (thresholds TBD, OQ-06), Bangla strings for B's pages | M19, FR-M19-01, -02 | 3 |
| C-17 | C | Bangla strings for C's employee-facing pages (candidate portal, consent notice) in `*.hiring.json`; load-test rerun; pilot go-live support; hardening of C's modules | M16 and M12 follow-up | within M16 and M12 |
| All | A, B, C | Hardening: freeze features at the start of day 4 of week 6, then fixes only | PRD 13.3 | |

Gate 5: all 22 modules meet their acceptance rows; load test rerun with hardware stated; pilot go-live.

## 7. Conflict checks (run before every merge)

1. `git diff --name-only main...<branch>` lists only paths the branch owner owns (section 3). Anything else is moved to its owner.
2. No change to `package.json`, `package-lock.json`, `schema.prisma`, `env.ts` or `.env.example` on B's or C's branch.
3. No edit to another person's message file, seed file or component folder.
4. A signature in section 4 changed? The consumer has been told and has acknowledged.
5. `main` is green on typecheck, tests and the mock compile eval after the merge.

## 8. Cut lines if the 14-day demo slice is fixed

Apply the Plan's cut order (PRD 13.4) and keep each person's cut inside their own files:

| Cut, in order | Owner of the cut |
|---|---|
| Chunks and search; send whole documents (item 5) | C |
| Weekly briefing email; show the numbers on a page (item 4) | B |
| Built-in late-arrival agent; keep the pending-leave chaser (item 6) | B |
| Accessibility CI; keep a manual check (item 7) | A |

Never cut: sign-in and roles (A), attendance and leave (A), exit handover scenario (A), compiler, dry run, review rule and executor tests (B), evidence status and quote check (C), bias test and model card (C), deploy doc followed once (C).

## 9. Open items for the team

| Item | Decision needed |
|---|---|
| Names for A, B and C | Assign. A needs backend and HR-domain strength; B needs AI and rules-engine strength; C needs full-stack and delivery strength |
| Whether the deadline allows 14 days or about 19 working days for Tier 1 | See capacity note in section 1; also PRD OQ-01 |
| Split message files and `docs/results/*.md` for README | These two deviate slightly from the Plan to keep files unshared; confirm |
| Backups for each module | The Plan requires a named backup per module (Plan p.64); assign one of the other two people per module |
