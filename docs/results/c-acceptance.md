# C acceptance check (Gate 5, M9 to M16)

Checked on 11 Dec 2026 on branch `dev/c-hiring-evidence`. Each row is one PRD acceptance row that C owns or shares.

- **Pass:** the acceptance test in the PRD is met and covered by a test or a recorded check.
- **Partial:** the C part is done, but something outside C, or a human step, is still open.
- **Not C:** another person owns the row.

Details of every check are in `docs/c-tasks/C-DONE.md`.

## M9 Jobs and intake

| Row | Status | Evidence |
|---|---|---|
| FR-M9-01 | Pass | `jobs.ts`; DRAFT to OPEN through Publish (C-12 e2e test 1) |
| FR-M9-02 | Pass | `draft-criteria.test.ts`; the draft is never saved without a recruiter (C-8, checked in Chrome) |
| FR-M9-03 | Pass | `criteria.test.ts` (protected terms refused on the server) |
| FR-M9-04 | Pass | Admin application form (C-12 e2e test 1) |
| FR-M9-05 | Pass | `intake.test.ts`; HTTP checks: 10 MB gives 413, .exe gives 400, the honeypot gives 400, the 6th from one IP gives 429 |
| FR-M9-06 | Pass | `intake.test.ts` (one transaction; a duplicate returns the existing application) |
| FR-M9-07 | Pass | `intake.test.ts` and an HTTP check (no consent gives 400) |
| FR-M9-08 | Pass | `extract.test.ts`; a failed read keeps the application |
| FR-M9-09 | Pass | Low-text notice and paste path (`PasteTextForm`) |
| FR-M9-10 | Pass | `stages.ts`, six fixed stages |
| FR-M9-11 | Pass | `consent.test.ts` (versions match both notice files) |

## M10 Evidence-checked review

| Row | Status | Evidence |
|---|---|---|
| FR-M10-01 to -08 | Pass | `evidence.test.ts`, `evidence-status.test.ts`, `evidence-normalise.test.ts`; the e2e test opens the passage before Verify; the seed shows "4 of 6 sourced" |
| FR-M10-09 | Pass | `EvidenceStatusPill` (word and icon); axe 0 violations |
| FR-M10-10 | Pass | `pipeline.test.ts`: the board sorts only by date applied, name or days in stage |
| FR-M10-11 | Pass | `EvidencePanel` interview questions for weak criteria |
| FR-M10-12 | Pass | `evaluate-v1` prompt and schema, no score field (B's prompt, checked by C) |
| FR-M10-13 | Pass | Seed fixture with one amber item (e2e test 2) |
| FR-M10-14 | Pass | `portal.test.ts`: the view has only the listed fields and no review words |

## M11 Evaluations, model card, compliance

| Row | Status | Evidence |
|---|---|---|
| FR-M11-01, -02 | Not C | B (compile eval) |
| FR-M11-03 | Partial | Dataset of 30 résumés (10 with Bangla) and a mock run in `evals/results/evidence-2026-12-11.json`. Open: two human markers, and a real-model run |
| FR-M11-04, -05 | Partial | Mock run: 120 of 120 pairs identical, and the table is in `docs/results/bias.md`. Open: a real-model run |
| FR-M11-06 | Partial | `/docs/model-card` with versions and results. Open: a contact address |
| FR-M11-07 | Pass | `/docs/compliance` with the "last reviewed" date |
| FR-M11-08 | Shared | C's unit, integration and e2e layers are in place; the contract tests are B's |

## M12 Ship

| Row | Status | Evidence |
|---|---|---|
| FR-M12-01 | Partial | CI jobs: check, database, e2e (new) and docker. Open: the first GitHub run of the e2e job |
| FR-M12-02 | Not C | A (`/api/health`) |
| FR-M12-03 | Partial | `docker compose config` lists db, migrate, app and scheduler. Open: a real `up` (Docker Hub was rate-limited here) |
| FR-M12-04 | Pass | `deploy/backup.sh`; restore tested twice with matching counts |
| FR-M12-05 | Open | Needs a person who did not write `docs/deploy.md`, on a clean machine |
| FR-M12-06 | Partial | k6 results in `docs/scale.md`, marked preliminary. Open: reference hardware and the agent scenario |

## M13 to M16 Full hiring

| Row | Status | Evidence |
|---|---|---|
| FR-M13-01 | Pass | Only OPEN jobs are listed; draft and closed jobs read "not open" (live check) |
| FR-M13-02 | Pass | `careers.test.ts` and HTTP checks with the same limits as M9 |
| FR-M13-03 | Pass | Honeypot and IP limit are live; launch checklist in `docs/deploy.md` |
| FR-M14-01 | Pass | `pipeline.test.ts`: a skip is refused and a rejection needs a reason |
| FR-M14-02 | Pass | `scorecards.test.ts`: a duplicate is refused, including the race case |
| FR-M14-03 | Pass | `interviews.test.ts`; the .ics file came back 200 for the interviewer and 404 for others |
| FR-M14-04 | Pass | `loadFrom` test (14-day window) |
| FR-M14-05 | Pass | Board: 0 "%" characters, "4 of 6 sourced", a dropdown on each card |
| FR-M15-01 to -03 | Pass | `offers.test.ts`; amount "Hidden" for a manager; the creator cannot approve |
| FR-M15-04 | Partial | Accepting hires the candidate and opens `/employees/new?prefill=`. Open: A's form must read `prefill` |
| FR-M15-05 | Pass | No offer letter is generated |
| FR-M16-01 | Pass | `portal.test.ts`, `portal-db.test.ts` (7 days, reusable, only the hash stored). Emails need `SMTP_URL` |
| FR-M16-02 | Pass | Portal shows the job, plain stage and date (English and Bangla) |
| FR-M16-03 | Partial | Withdraw sets everything and `anonymiseWithdrawn` waits for the grace period. Open: A's `startAnonymisation` and export are stubs |
| FR-M16-04 | Pass | `portal-db.test.ts`: A's link cannot read, withdraw or export B |
| FR-M16-05 | Pass | `portal.test.ts` (templates); emails are sent on every move and on intake. Open: one real SMTP send |
