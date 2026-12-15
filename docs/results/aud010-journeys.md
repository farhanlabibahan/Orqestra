# AUD-010 — journey and regression evidence

Date: 15 December 2026. Scope: tests and documentation only; no product code or schema was changed.
Rehearsals below were **automated runs, not human-witnessed**. Nothing here was run against production data or a
real mail, OIDC or AI provider.

## How to run

All database tests need a disposable PostgreSQL 18 server and refuse to run against a database whose name does not
carry the prefix they require.

| Suite | Command | Needs |
|---|---|---|
| Full unit and integration | `npx vitest run --maxWorkers=1` | Optional env vars below enable the database/SMTP tests; without them those tests are skipped, and a skip is not a pass |
| Browser journeys (Vitest) and Agent Studio (Playwright) | `npm run e2e` | `DATABASE_URL` of a server where it may create/drop its own `orqestra_e2e_*` database, `AUTH_SECRET`, `CRON_SECRET`, `PW_CHROMIUM_PATH` (Vitest browser specs), and `npx playwright install chromium` (Agent Studio spec) |
| One browser spec | `npm run e2e -- e2e/aud010-journeys.spec.ts` | as above |

Database test variables (each database is created empty and migrated with `npx prisma migrate deploy`):
`AUD010_TEST_DATABASE_URL` (name starts `orqestra_aud010_`), `AUD010_SEED_DATABASE_URL` and
`AUD010_SEED_DEMO_DATABASE_URL` (names start `orqestra_aud010_seed`, both migrated), `AUD011_TEST_DATABASE_URL`
(`orqestra_aud011_`), `AUD012_TEST_DATABASE_URL` (`orqestra_aud012_`), plus `AGENT_TEST_DATABASE_URL`,
`AUD005_TEST_DATABASE_URL`, `AUD014_TEST_DATABASE_URL`, `TEST_DATABASE_URL`, and for mail
`AUD012_SMTP_URL`, `AUD012_MAILHOG_URL`, `AUD005_TEST_SMTP_URL`, `TEST_SMTP_URL` (loopback MailHog only).

## New tests

| File | What it proves |
|---|---|
| `src/server/agents/api-v1.integration.test.ts` | `/api/v1` through the real route handlers: OpenAPI lists every resource and scope; key shown once, only SHA-256 and an 8-character prefix stored; creation refused for a rejected caller; 401/403/200, `WWW-Authenticate`, `lastUsedAt`, revocation; bad limit/cursor give 400; unknown resource 404; cursor paging without repeats; leave reason and decision note, event metadata, credentials and candidate identity never appear |
| `src/server/agents/builtin-agents.integration.test.ts` | PRD work-policy defaults; both built-in agents seeded once, published, with the PRD triggers and severities; late-arrival note reaches only the employee's manager for today's late check-ins, once; leave chaser reaches the manager only for PENDING requests older than two days |
| `src/server/agents/imports-validation.integration.test.ts` | Missing emails and non-ISO or impossible dates are rejected with reasons and an error file; nothing is written on preview; confirming applies only the valid row; candidate rows with missing email are rejected |
| `src/server/seed-idempotence.integration.test.ts` | `seed` and `seed --demo` leave every table unchanged when run twice; the demo company goes only to the separate `_demo` database and the real database receives no employees or departments |
| `e2e/aud010-journeys.spec.ts` | Settings, employee list/profile, exit pages, agent list and CSV import, inbox privacy, and impact report with CSV download, each opened by the permitted role and refused to the others by direct URL |

## Final regression (15 Dec 2026, disposable PostgreSQL 18 and MailHog in Docker)

| Check | Result |
|---|---|
| `npx vitest run --maxWorkers=1`, all database/SMTP variables set | 92 files passed, 4 skipped; 702 tests passed, 6 skipped, 1 todo |
| `npm run lint`, `npm run typecheck`, `npm run build`, typecheck after build | pass |
| `git diff --check`, `npm audit` | pass (0 vulnerabilities) |
| `npm run e2e` rehearsal 1 and rehearsal 2 | each: 24 Vitest browser files passed, 3 skipped; 64 tests passed, 4 skipped; 2 Agent Studio Playwright tests passed |

Skipped tests are those whose prerequisites were absent or that are intentionally conditional (for example the
empty-company setup spec runs only with `E2E_EMPTY=1`). They are not counted as passes.

## Requirement evidence for the AUD-010 rows

"Verified" means a passing test cited here exercises the stated behaviour. "Partial" lists what is and is not proven.

| Row | Status | Evidence and limits |
|---|---|---|
| FR-M1-04 | Partial | `e2e/account-directory.spec.ts` and `src/server/platform/onboarding.test.ts` run in the regression. No single HR-request, Super-Admin-provision, invite and set-password browser journey exists. |
| FR-M1-07 | Partial | Defaults verified (builtin-agents test); settings page opens for Owner/Admin and is refused to employees (e2e). Editing and saving settings was not exercised. |
| FR-M1-10 | Verified | seed-idempotence test, both modes. |
| FR-M2-05 | Partial | List and profile open for Admin and are refused to employees by direct URL. Search, department filter and attendance panel not asserted. |
| FR-M3-07 | Partial | `e2e/zz-database.spec.ts` (two simultaneous check-ins leave one row) passes. Load evidence remains preliminary; see FR-M12-06. |
| FR-M5-06 | Partial | Staff list and new-case pages, 404 for an unknown case, employee reaches `/exit` and not `/exit/new`. An employee viewing a real case of their own was not exercised. Closing behaviour is covered by existing `exit.integration` tests. |
| FR-M7-17 | Partial | `/agents` opens for Super Admin; pause and resume covered by `versions.integration`. List columns were not asserted. |
| FR-M7-18–22 | Partial | `e2e/agent-studio.spec.ts` (review, publish, run, capped AI, Bangla and keyboard) passed in both rehearsals; `versions.integration` covers different reviewer and recent dry run. Not asserted: the three example requests, the error wording, the ten-record dry-run table in the browser. |
| FR-M7-23–24 | Partial | Inbox opens for three roles and never shows another recipient's proposals. Accept and dismiss, and display of the producing rule, were not exercised. |
| FR-M8-01, 02, 03, 06 | Verified | builtin-agents test and seed-idempotence test (demo database holds the built-in agents). |
| FR-M12-06 | Not run | `loadtest/checkin.js` exists; no k6 run was made. Per the PRD the claim stays "load test planned"; `docs/scale.md` remains preliminary. |
| FR-M14-04 | Partial | Load calculation covered by `interviews.test`. The page-level display by role was not exercised. |
| FR-M15-04 | Partial | `offers.test` covers send, accept (hire and prefill data) and decline. Form population in a browser was not exercised. |
| FR-M16-03, FR-M17-01–03 | Verified under AUD-011 | `rights-journey.integration` and `e2e/candidate-rights.spec.ts` passed again in this regression. |
| FR-M18-01 | Partial | All six resources are scoped and listed in OpenAPI; 200 responses were exercised for four (`employees`, `leave`, `applications`, `events`); `agent-proposals` and `exit-cases` share the same handler but were not requested. |
| FR-M18-02, FR-M18-06 | Verified | api-v1 test. |
| FR-M18-03–05 | Partial | `webhooks.test` and `webhook-receiver.integration` (AUD-012) passed again: signatures, retries, stale and duplicate rejection, event write independent of delivery. The delivery worker and failed-delivery UI were not exercised. |
| FR-M19-01 | Partial | Page, CSV download and refusal for employees verified; KPI maths by `impact.test`. Self-reported labelling was not asserted. |
| FR-M19-02 | Verified | `bottlenecks.integration` (findings beyond threshold only, versioned cutoffs) passed. |
| FR-M21-01 | Partial | Both importers previewed at service level. Browser file upload was not exercised. |
| FR-M21-02 | Partial | Dry-run counts, error-file content and atomic apply or rollback verified at service level. The browser download was not exercised. |
| FR-M21-03 | Verified | imports-validation test. |

## Known limits

- Rehearsals were automated and not human-witnessed. No hosted CI run, real mail provider, OIDC provider, AI model or production deployment was used.
- No product defect was found by the new tests. Two test-setup issues were corrected in the tests themselves (database-name guards, and the demo seed writing to a separate `_demo` database).
- `npm run e2e` fails at sign-in without `AUTH_SECRET` and `CRON_SECRET`; this is the startup validation working as designed.
