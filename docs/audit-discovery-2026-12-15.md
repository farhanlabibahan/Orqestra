# Showcase audit: discovery and evidence in progress

Date: 15 December 2026. Revision audited: `1333ebe` on `main`.

This is a working record, not a completed requirement audit or a showcase-readiness declaration. No implementation changes have been made. Results below distinguish tests run in this audit from historical reports.

Continuation note: the Phase Two continuation was audited on the current clean checkout at `2bd7cfb` on `main`. The original discovery revision reference above is preserved as historical provenance. The finalized matrix, backlog and handoff are in `audit-requirement-matrix-2026-12-15.md`, `audit-backlog-draft-2026-12-15.md`, and `audit-final-2026-12-15.md`.

## Architecture and source boundaries

Orqestra is a Next.js 16 App Router application with React 19, server actions and route handlers, Prisma 7 and PostgreSQL. A Tauri shell loads the same web application. `src/server/hr`, `src/server/hiring`, `src/server/agents`, and `src/server/ai` contain domain logic; `src/lib` holds shared rules and schemas. The signed-cookie session identifies an active user and one of three account roles. Page checks and server guards enforce access; the PRD's later three-role policy supersedes older manager/recruiter role assignments. Scheduled agent, webhook and retention work runs through an authenticated cron endpoint. File storage defaults to local disk. A separate demo database is selected using process-global state, so the deployment guide requires disabling demo mode on a shared server.

Sources reviewed include `PRD.md`, the 74-page Build-From-Scratch Plan (particularly page 29 for interviews), the separate HR product plan, `design.md`, `docs/access-architecture.md`, deployment and result reports, code, schema, migrations and test configuration. The HR product plan proposes a broader pilot product than the PRD's defined Tier 1 and Tier 2 modules; reconcile these sources before treating every proposed pilot capability as an approved showcase requirement.

## Evidence gathered in this audit

| Check | Result | Limits |
|---|---|---|
| `npm ci` | Passed; 602 packages installed | npm reported peer overrides and seven high-severity advisory findings; applicability remains to be assessed. |
| Prisma generate and validate | Passed | Local Node 24; documented deployment uses Node 22. |
| Five migrations | Passed on a new PostgreSQL 18 audit database | Does not prove upgrades from every historical database. |
| Lint, typecheck, production build | Passed | Build used synthetic secrets and the isolated database. |
| Unit suite | 629 passed, 15 skipped, one todo | Re-run outside the sandbox because the OIDC fixture needs a loopback listener. |
| Database-enabled suite | 642 passed, two failed, one todo | Agent version assertion expects the old Admin permission. Exit test failed on an unseeded database but passed after demo seed; it assumes a particular seeded case. |
| Health endpoint | HTTP 200, database `ok`, AI provider `mock` | Provider name is reported; health does not exercise an AI service. |
| Browser suite | 43 passed, five failed, two skipped; one suite failed discovery | Three tests expected a different job redirect, one expected older manager access, and one sign-in timed out. The Agent Studio file failed Vitest discovery because it uses Playwright Test. |
| Agent Studio browser tests | Two passed under Playwright Test | Separate isolated server and database, mock AI. |
| Interview scheduling | Browser scheduled a seeded SCREEN application, and the `.ics` response contained the expected 09:00 UTC for 15:00 Dhaka | The application remained SCREEN and no `interview.scheduled` Event was recorded. This does not verify the complete interview journey. |
| Mock evaluation | Compiler valid-spec 24/30 (80%, target 90%); safe rejection 15/15; evidence agreement 62.8% against designed labels; bias 120/120 pairs | No human-labelled or real-model quality claim follows from these mock results. Compiler dry-run equivalence was not measured in this run. |

The documented `.env.example` is absent and ignored by `.gitignore`. The CI check prints a missing-file error but can still return success because the failing `grep` is in a `for` command substitution. The earlier discovery summary incorrectly predicted this step necessarily fails CI.

## Interview Management: initial trace

The Build-From-Scratch Plan page 29 and PRD FR-M14-01–05 specify sequential stage changes, per-criterion scorecards, scheduled interviews stored in UTC, calendar files and 14-day interviewer load. FR-M22-02 adds calendar integration; FR-M16-05 covers stage emails. The separate HR product plan also proposes that scheduling updates the stage, requests feedback after the meeting, and supports a broader decision workflow. Its status relative to the PRD needs an explicit product decision.

| Journey step | Current evidence and status |
|---|---|
| Job and application | Hiring browser tests exercise creation, consented intake, evidence check and source verification. The full journey remains under test. |
| Shortlisting | The fixed pipeline uses APPLIED → SCREEN → INTERVIEW → OFFER → HIRED, plus REJECTED; moves are explicit and have a stale-state check. Existing unit tests cover basic move rules. |
| Scheduling | The application page has a form for date, format and interviewers. A browser test scheduled an interview and returned a calendar event at the expected UTC time. Scheduling, stage movement and candidate notification are separate; the broader workflow is not verified. |
| Interview execution | No execution state, completion action, meeting link/location or rescheduling flow was found in the inspected interview model and form. The broader product plan needs scope reconciliation. |
| Feedback | A scorecard form supports ratings, recommendations and notes. The public server entry requires an Admin or Super Admin, although the pure helper accepts a named Employee interviewer. The scheduler also only selects Admin and Super Admin users. Thus ordinary staff cannot be assigned and independently submit feedback through the current flow. |
| Decision and offer | Stage changes and offers are separate human actions; offer approval and acceptance are implemented. End-to-end decision, rejection and offer consistency remain unverified. |
| Audit | `interview.scheduled`, `scorecard.added`, and offer event names are absent from `EVENT_VERBS`; `emitHiring` returns without writing them. This is a confirmed code-path finding, not a passed integration test. |

Existing tests inject mock stores and emitters for interview and scorecard logic. They do not prove the production entry-point authorization, database audit, scheduling-to-stage transition, or candidate notification. Current `e2e/hiring.spec.ts` does not cover the interview journey.

## Open verification

Diagnose the browser sign-in timeout; test the rest of the interview journey across real roles and database; verify HR, hiring, API and data-rights flows individually; review responsive UI and accessibility; assess real-service and deployment configuration; finish the requirement-level matrix and ticket backlog. Historical evaluation reports document real-provider compiler misses and mock-only evidence/bias results; do not present those as current real-model validation.
