# Orqestra: two-day finish plan

Goal: finish the highest-value release work in 48 hours and leave the project with a clear, defensible showcase/release state.

## Priority order

### P0 — Day 1 morning: establish a passing baseline

- [x] Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`.
- [x] Run the disposable-database regression and browser suite documented in `docs/results/aud010-journeys.md`.
- [x] Record the exact results and any new failures in this plan.
- [x] Do not start feature work until the baseline is green or failures are triaged.

Baseline progress, 23 Dec: lint and typecheck passed. `npm test` outside the sandbox passed 1,042 tests; 96 were skipped and one is todo. The sandboxed run failed because local IPC and loopback sockets were denied. The production build initially failed on a settings prerender error; after moving settings priming behind the request-bound session read, `npm run build` passed. A disposable PostgreSQL 17 cluster was initialized and all 24 migrations applied for browser testing; database-backed and browser results remain pending.

Browser baseline (23 Dec): Vitest browser suite: 61 passed, 8 failed, 4 skipped. Failures: role sign-in timeout, exit not-found wording, duplicate interviewer checkbox locator, mock AI notice expectation, two employee navigation expectations, and two sidebar styling expectations. Agent Studio: 1 passed, 1 failed (expected two matches but observed three), 1 skipped. The focused settings/session unit tests passed (14 tests) and lint passed after the build fix. Browser acceptance is not yet met.

Follow-up: fresh disposable PostgreSQL 17 databases and mock AI: database-enabled regression 1,133 passed, 5 skipped, 1 todo; main browser suite 69 passed, 4 skipped; Agent Studio 2 passed, 1 skipped. A repeat of the eight affected browser files passed 21 tests; a second Agent Studio run passed 2 and skipped 1. No MailHog or real model was configured, so skipped cases remain unverified. The initial revocation failure exposed a five-second session cache; session/account state is now checked on every request, adding a database lookup to authenticated requests. Updated stale browser assertions, scoped the interview selector, and compared the agent map count with its actual run. Lint, typecheck, and the production build passed after these changes.

The disposable PostgreSQL server has been stopped; its cluster remains at `/private/tmp/orqestra-day1-pg.7diAgZ`.

### P0 — Day 1: close the demo-critical browser gaps

Add focused browser tests and fix defects only for these journeys:

- [x] Settings: edit and save one permitted setting; verify an Employee is refused.
- [x] People: search and department-filter the employee list.
- [x] Exit: let an Employee open their own exit case and verify another case is refused.
- [x] Agents: verify list details, then Accept and Dismiss a proposal with a reason (`e2e/agent-studio.spec.ts` passed twice; current UI uses cards rather than columns).
- [x] Hiring: verify offer-form prefill after accepting an offer (full suite and focused repeat passed).
- [x] Hiring: verify interviewer load is visible to HR/Admin.
- [x] Imports: exercise browser upload, preview, row-error download, and apply.
- [x] Reports/API: verify webhook delivery status UI using a synthetic failed delivery and verify Employee access is refused. The delivery worker and public HTTPS delivery remain unverified by this browser test.

Existing coverage: `e2e/offer-prefill.spec.ts` checks the populated employee form, and `e2e/agent-studio.spec.ts` checks agent status, last run and decision counts and exercises proposal acceptance and dismissal. Both passed in the full run and in a repeat.

Acceptance: the focused journeys pass twice, with no authorization regressions and no unrelated UI changes.

23 Dec follow-up: `e2e/day1-p0.spec.ts` and `e2e/aud009-ai.spec.ts` passed twice on fresh disposable PostgreSQL 17 databases (7 tests per run). Settings, search, own/other exit cases, interviewer load, CSV download/apply, and synthetic webhook status were exercised. The first trial exposed an incorrect test expectation for the empty-search message; the corrected test passed both subsequent runs. Agent Studio and offer-prefill were separately verified twice as noted above.

An additional model-card regression verified a saved HTTP provider overrides the mock environment label: the expanded suite passed 8 tests and the provider case passed again independently. No HTTP model call was made. Lint, typecheck and the production build passed.

### P0 — Day 1 afternoon: make the showcase claims accurate

- [x] Update `docs/showcase-readiness-2026-12-15.md` with the new test results and identify its matrix as historical.
- [x] Label AI results by actual source: historical mock and historical local Ollama compiler runs; real-model evidence and bias remain unmeasured.
- [x] Ensure the model card labels mock, historical-local-model, and unmeasured results separately, and reads the active provider from saved settings as well as the environment.
- [x] Add the current limitation list to `docs/demo-release-notes.md` and correct the public documentation's outdated claim that AI-derived evidence never affects applicant order.

### P1 — Day 1 evening: improve release automation

- [x] Add a verified `eval:compile` package/CI command using the mock provider (`eval:compile:check` and `.github/workflows/compiler-evaluation.yml`; hosted run pending).
- [x] Make the command fail when evaluation thresholds are missed or unmeasured, without weakening thresholds.
- [x] Run the compiler evaluation and record the measured result honestly.
- [x] Add a short CI/release checklist covering lint, typecheck, tests, build, audit, and E2E (`docs/release-checklist.md`).

23 Dec mock compiler evaluation, synthetic fixtures, fixed reference time `2026-12-23T10:00:00Z`, disposable PostgreSQL 17: valid specifications 28/30 (93.33%; target 90%), semantic matches 24/30 (80%; target 80%), safe rejections 15/15 (100%; target 100%), and dry-run equivalence 25/25 (100%; target 100%). The strict command exited 0. A separate run without a fixture database correctly exited nonzero with dry-run equivalence unmeasured. These are mock results, not a real-model quality or fairness measurement. Result files remain under `/private/tmp/orqestra-day1-pg.7diAgZ/`; hosted GitHub Actions execution has not been verified.

Verification: the threshold test covers each missed and unmeasured metric, and lint, typecheck, environment-template validation and `git diff --check` passed. The disposable PostgreSQL server was stopped after the evaluation.

### P1 — Day 2 morning: accessibility and language pass

- [x] Run a focused keyboard pass on sign-in, dashboard, settings, agents, hiring, and candidate portal.
- [x] Fix the accessibility issues found in that pass: Agent Studio example buttons now expose their visible labels and full example requests to assistive technology.
- [x] Confirm Bangla font loading and conduct a preliminary review of high-traffic Bangla strings. Native-speaker review remains outstanding.
- [x] Run axe on the changed routes and record the result.

24 Dec: `e2e/day2-accessibility.spec.ts` checked serious/critical WCAG 2 A/AA and 2.1 A/AA axe findings, document overflow and the first three keyboard-reachable main controls on sign-in, dashboard, settings, Agent Studio, hiring and a synthetic candidate portal at 1280×800 and 390×844. It also used the keyboard to toggle password visibility and open/escape the withdrawal dialog with focus returned. The original Agent Studio example buttons failed axe's label-content-name-mismatch rule; deriving their accessible names from visible content plus screen-reader example text resolved it. The focused suite, existing axe and accessibility-fix suites passed 7 tests, and the separate Agent Studio suite passed 2 (1 real-model test skipped). Chromium reported Noto Sans Bengali actually rendering the Bangla candidate-portal heading. Eight i18n unit tests passed, including key, nonempty value and placeholder parity for all four English/Bangla catalogues; common attendance, leave, careers, consent and portal strings received a preliminary comparison. This is not a native-speaker, screen-reader or full WCAG review, nor an exhaustive check of every control, color, zoom level or state.

Lint, typecheck, production build and `git diff --check` passed; the disposable PostgreSQL server was stopped after testing.

### P1 — Day 2 afternoon: deployment confidence

- [x] Run `docker compose up -d --build` and verify app startup, migration, scheduler, health, local mail outbox, and backup/restore. The current application has no SMTP transport, so MailHog delivery is not applicable; real Brevo delivery remains unverified.
- [x] Run the deployment guide on a clean machine if one is available; otherwise mark this explicitly as deferred. Deferred: an independent tester and clean machine are not available in this session.
- [x] Run `npm audit` and `npm audit --omit=dev`.
- [x] Remove or document any disposable containers and temporary test databases.

Dependency audit (24 Dec): production-only audit reported 0 vulnerabilities. The full audit reported 2 high-severity package entries, `mysql2@3.24.4` and its parent `prisma@7.10.1`, for GHSA-f763-mv98-7rv9. Prisma pins mysql2 exactly; the app schema uses PostgreSQL and no application mysql2 imports were found, but complete non-reachability is not established, and the Docker image includes development dependencies. npm proposes a breaking Prisma 8 upgrade; no forced upgrade was applied. Assess and resolve the advisory before production release.

Compose rehearsal (24 Dec): repaired a duplicated malformed section in `docker-compose.yml`, passed `SETUP_KEY` to the app, and copied the documented CLI scripts into the image. A separate project `orqestra-day2-check`, test-only env file and loopback port 34329 built and started PostgreSQL 18, migration, app and scheduler. Database/app health passed; 24 migrations were present, the setup-key prompt displayed, the scheduler remained running with no failure in its logs and the scheduler container's authenticated cron request returned HTTP 200. The outbox transport wrote a synthetic message which the documented CLI displayed before and after an app restart. `deploy/backup.sh` produced a dump; restoring it into a separate disposable database preserved a synthetic marker and all 24 migration records. No real email, OIDC, model or public webhook was contacted. Build-stage Prisma emitted OpenSSL-detection warnings, though the runtime migration and checks succeeded; review the build environment if they recur.

The isolated project's containers are stopped, not deleted. Its volumes `orqestra-day2-check_dbdata` and `orqestra-day2-check_storage`, image `orqestra-day2-check:local`, network and synthetic backup remain for inspection. Temporary configuration and backup: `/private/tmp/orqestra-deploy-check.xC4dh9`. The separate local PostgreSQL cluster `/private/tmp/orqestra-day1-pg.7diAgZ` is also stopped and retains synthetic test databases and evaluation results. No other projects or databases were removed.

### P1 — Day 2 late afternoon: final verification and handoff

- [x] Run the complete regression suite one final time after all changes.
- [x] Run `git diff --check` and confirm `git status` is clean except for intended changes.
- [x] Update the requirement matrix and showcase-readiness report (later evidence is clearly separated from the historical 15 December matrix counts).
- [x] Create a short “known limitations” section covering correction requests, real-model evaluation, load testing, real external providers, and unsupported interview workflows (`docs/demo-release-notes.md`).
- [x] Commit the work with a focused message.

Final verification (24 Dec): lint, typecheck before and after build, production build, environment-template validation and `git diff --check` passed. With fresh disposable PostgreSQL 17 databases, the database-enabled suite passed 1,139 tests with 4 skipped and 1 todo. The complete Vitest browser suite passed 79 with 4 skipped, and Agent Studio passed 2 with 1 real-model test skipped. No real mail, OIDC, AI model or public webhook was used; skipped tests are not passes. The PostgreSQL cluster was stopped and retains the `orqestra_final_*`, `orqestra_aud*_final*` and `orqestra_eval_final` synthetic databases under `/private/tmp/orqestra-day1-pg.7diAgZ`. Full npm audit remains open as documented above, and independent clean-machine and hosted CI runs remain outstanding.

## Explicitly defer beyond two days

These should not block the two-day finish unless they are required for a specific live launch:

- Human marking of all 180 evidence rows.
- Real-provider AI evidence and bias evaluation.
- Full k6 scale testing, including the agent workload.
- Candidate correction-request workflow (FR-M17-05 / OQ-09).
- Full screen-reader, native Bangla-speaker, and comprehensive WCAG review.
- Interview rescheduling, cancellation, reminders, and per-round scorecards.
- S3 storage implementation.
- Commercial OIDC, production SMTP, and public HTTPS webhook validation.

## Definition of done after two days

- All P0 items are complete or have a written, reproducible blocker.
- The focused browser journeys pass twice.
- Lint, typecheck, unit/integration tests, build, audit, and E2E results are recorded.
- Demo and release documentation make no unsupported production or AI-quality claims.
- Remaining gaps are explicitly tracked as deferred work, not silently treated as complete.
