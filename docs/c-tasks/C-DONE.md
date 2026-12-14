# Person C: done

Move a task here from `C-TODO.md` when it is finished. For each one, write the date, the commit, and what was checked.

Format:

```
### C-n. Title
- Date: YYYY-MM-DD
- Commit: <hash> on dev/c-hiring-evidence (or PR link)
- Checked: tests run, pages opened, acceptance rows that pass
- Left over: anything moved back to C-TODO.md
```

---

## Phase 0

### C-0. Day 0 checklist
- Status: done, per the team. The repository and protected `main` exist.
- Not done yet: the licence choice. This is listed under "Other C items" in `C-TODO.md`.

## Phase 1 (already on `main`, not yet on the c branch)

These tasks were committed to `main` by Farhan Labib on 8 Dec 2026, in commit `16ae535` with follow-up `19cf5b7`. The details are in `docs/results/c-phase1.md`. They reach the c branch in Step 0 of the to-do (merging `main`). The items in that write-up that were "not verified" are listed in Step 1 of `C-TODO.md`.

### C-1. Jobs, criteria, intake, consent, upload checks (M9, FR-M9-01 to -07, -11)
- `src/server/hiring/criteria.ts` (protected-term guard, 4 to 8 rule), `jobs.ts` (create, update, publish DRAFT to OPEN), `intake.ts` and `intake-server.ts` (Zod, MIME and extension allow-list, 5 MB, honeypot, 5 per IP per hour, one transaction), `applications.ts` (`upsertCandidate`, `createApplication`), `consent.ts` (notice version `2026-12-v1`).
- Content: `src/content/consent.en.md` and `consent.bn.md`.
- Pages: `/hiring`, `/hiring/jobs/new`, `/hiring/jobs/[id]`, `/hiring/applications/[id]`, and `POST /api/applications`.
- Tests: `criteria.test.ts`, `intake.test.ts`, `consent.test.ts`, `integration.test.ts` (skipped without `TEST_DATABASE_URL`).

### C-2. Text extraction, chunking, text-failure path, stages (M9, FR-M9-08 to -10)
- `extract.ts` (unpdf and mammoth), `src/server/chunks.ts` (800 / 100), the paste-text fallback (`documents.ts`, `PasteTextForm`), and `stages.ts` (six fixed stages).
- Tests: `extract.test.ts`, `stages.test.ts`.

### C-3. Docker, CI (M12, FR-M12-01, -03)
- `Dockerfile`, `docker-compose.yml` (app, Postgres 18, MailHog profile), `.dockerignore`, `.github/workflows/ci.yml` (lint, typecheck, test, a placeholder mock compile eval, build, an env-doc check, a DB test job and a Docker build job), and a first draft of `docs/deploy.md`.
- Not yet done: the e2e step in CI, the scheduler service in compose, and a real Docker run. These are in `C-TODO.md` Step 1 and C-11.

### C-4. Fixture resumes and hiring seed (Plan Appendix D)
- `prisma/fixtures/resumes/` has 8 files (4 PDF, 4 DOCX; Bangla text in the DOCX files only; file 08 stands in for a scan), with the generator in `prisma/fixtures/scripts/make-fixtures.ts`.
- `prisma/seed/hiring.ts` adds one OPEN "Operations Coordinator" job with 6 criteria, 8 applications, consents, text and chunks, and one stored fixture evaluation: 4 Self-reported, 1 Needs verification, 1 Missing. The seed can be run twice safely.
- Tests: `seed.test.ts`.

---

### Step 0. Bring the c branch up to date
- Date: 2026-12-11
- Commit: `7913b78` (merge of `main` into `dev/c-hiring-evidence`)
- Checked: `npm ci`, `prisma generate`, `typecheck` clean, `lint` 0 errors (1 warning in B's `compile.test.ts`), `npm test` 265 passed, 1 skipped.

### Step 1. Phase 1 gaps verified
- Date: 2026-12-11
- Checked against a local Postgres 16 with the demo workspace and the hiring seed:
  - 1a. `/hiring`, `/hiring/jobs/new`, `/hiring/jobs/[id]`, `/hiring/applications/[id]` all return 200 for a Recruiter and render the job, candidate and consent record.
  - 1b. `POST /api/applications` over HTTP: good PDF 201; same email again 200 with `duplicate: true` (one application); 10 MB file 413 "larger than 5 MB"; `.exe` 400 "Only PDF and DOCX"; no consent 400; honeypot filled 400; 6th application from one IP in an hour 429; signed out 403. No stack traces.
  - 1c. Database integration test with `TEST_DATABASE_URL`: 266 of 266 passed (seed is idempotent).
  - 1f. Scan fixture `08-arif-khan-scan.pdf` (29 characters of text) shows "Very little text was found. This may be a scanned PDF" with the paste form.
- Left over: 1d (Docker run) and 1e (A's config) stay in `C-TODO.md`.

## Phase 2

### C-5. Evidence check engine (M10, FR-M10-01 to -07, AI-13)
- Date: 2026-12-11
- Files: `src/lib/evidence-normalise.ts` (`normalise`, `quoteInSource`), `src/server/hiring/evidence-status.ts` (`deriveStatus`, `buildEvidenceItems`, `coverage`, `EvidenceItem` schema validated on read), `src/server/evidence.ts` (`evaluateApplication`, `verifyCriterion`, `getLatestEvaluation`, logic in `...With` functions with an injectable store).
- Checked:
  - 30 new tests pass: `evidence-normalise.test.ts` (case, spacing, curly quotes, NFKC, altered text rejected, under 12 characters rejected, Bangla vowel signs kept), `evidence-status.test.ts` (one test per status branch, coverage "4 of 6 sourced", no score key, shape validated on read), `evidence.test.ts` (withdrawn consent refused, no name/email/phone in the model request, fabricated quote gives Needs verification, AiUnavailable reaches the caller, verify sets who and when and emits once, Missing cannot be verified, Managers refused).
  - Full suite: 295 passed, 1 skipped (the database test, which needs `TEST_DATABASE_URL`). Typecheck clean, lint 0 errors.
  - Against Postgres with the mock: evaluate stored a row (`mock`, `evaluate-v1`) and an `AiCallLog` row with schema OK; the seed fixture reads as "4 of 6 sourced" and becomes "5 of 6" after verifying the amber item.
- Notes:
  - Quotes are checked against the redacted text the model saw.
  - Whole documents are sent, up to 24,000 characters each. Chunk retrieval was skipped, which is the Plan's first cut line.
  - With the mock, the 8 demo resumes get few matches, because the mock needs the first three words of a criterion label to appear in the resume. The stored fixture covers the demo.

### C-6. Candidate evidence page (M10, FR-M10-08 to -14)
- Date: 2026-12-11
- Files:
  - `src/components/hiring/EvidencePanel.tsx`, `EvidenceRow.tsx`, `EvidenceStatusPill.tsx`, `RunEvidenceCheck.tsx`
  - The evidence section on `src/app/(app)/hiring/applications/[id]/page.tsx`
  - `runEvidenceCheckAction` and `verifyCriterionAction` in `src/app/(app)/hiring/actions.ts`
  - `findQuote` in `src/lib/evidence-normalise.ts`, for highlighting
- What the page shows:
  - The coverage line first ("4 of 6 sourced").
  - One row per criterion with a word and an icon status pill, the quote, and a next step for the recruiter (taken from the HR Plan's evidence matrix).
  - "Open source passage" opens a dialog with the quote highlighted. If the quote is not in the text, it says so.
  - Verify stays disabled with "Open the source passage first" until the passage has been opened. Verified rows show who verified and when.
  - Summary, strengths, concerns and interview questions, each tagged "AI-assisted".
  - When AI is unavailable, a tint banner offers the manual path.
  - Managers see the review but get no buttons.
  - No score or percentage appears anywhere.
- Checked in Chrome against the demo database:
  - The seeded candidate shows "4 of 6 sourced" with one Needs verification row.
  - Verify is disabled until the passage is opened, then enabled. Clicking it changes the coverage to "5 of 6" and shows "Verified by …".
  - The passage dialog highlights the quote and closes with Esc.
  - "Run evidence check" on a new candidate stores a mock review and the page updates.
  - A Manager sees 0 Verify buttons and no run button.
  - The axe scan (WCAG 2.1 AA) shows 0 violations on the page and in the dialog. This included fixing the scrollable résumé text so it can be reached with the keyboard.
  - Unit tests: 3 new `findQuote` tests. The full suite passes (298 tests, 1 skipped). Typecheck is clean, and lint has 0 errors.

### C-7. Evidence evaluation set and runner (M11, FR-M11-03)
- Date: 2026-12-11
- Files: `evals/evidence/dataset.ts`, `labels.json`, `run.ts`, `README.md`, `evals/results/evidence-2026-12-11.json`, a CI step "Evidence eval (mock)", and the test `src/server/hiring/evidence-eval.test.ts`.
- The set:
  - 30 synthetic résumés for the demo role (6 criteria), with names and contacts removed. 10 mix Bangla and English and name local universities.
  - Each résumé is built from supporting sentences, related-but-not-supporting sentences, or nothing.
  - It is deterministic, so every run uses the same 30.
- The runner uses the production path (redaction, `runTask('evaluate')`, the core's status derivation) and needs no database.
- Mock result (11 Dec 2026):
  - Quote precision 100%, which is true by construction for the mock (24 of 24).
  - Fabrication before the check 0%, and 0 items shown as sourced wrongly.
  - Support agreement 62.8%. This is measured against the designed labels, not human marks. It is low because the mock only matches the first three words of a criterion label. **This is not a number to quote.**
- Checked: 4 new dataset tests pass, and the full suite passes (302 tests, 1 skipped). Typecheck is clean and lint has 0 errors.
- Left over: human marking, a real-provider run and the npm script (see `C-TODO.md`).

### C-8. Evaluations API and "Suggest criteria" (M9, FR-M9-02, AI-21)
- Date: 2026-12-11
- Files: `src/app/api/evaluations/route.ts`, `src/server/hiring/draft-criteria.ts`, `src/components/hiring/SuggestCriteria.tsx` (used in `JobForm`), and `suggestCriteriaAction` in `actions.ts`.
- API:
  - `POST /api/evaluations {applicationId}` returns 201 with the evaluation id.
  - Errors return plain messages, never a stack trace: 400 for a bad body, 401 when signed out, 403 for the wrong role, 404 for an unknown application, 409 for no consent or no text, 503 when AI is unavailable.
  - `GET ?applicationId=` returns the latest review for Recruiter, Admin, Owner and Manager.
- Job editor:
  - "Suggest criteria" is disabled until there is a title and description.
  - It fills the editor with a draft tagged "AI-assisted · draft-criteria-v1" and the note "Nothing is saved until you do". Undo restores the previous list.
  - Protected-term warnings still apply to drafted labels.
  - When AI is unavailable, it says "Write the criteria by hand."
- Checked:
  - 10 new tests pass: 5 for the draft (it never saves, protected terms are flagged, the AI-down path) and 5 for the route (status codes, roles, no leaked error text). The full suite passes (312 tests, 1 skipped). Typecheck is clean and lint has 0 errors.
  - Live over HTTP: 201 for a Recruiter, 403 for a Manager, 401 when signed out, 404 for an unknown id. A Manager's GET returns statuses and has no score key.
  - In Chrome: the button is disabled with no text. It drafts 5 criteria and Undo brings back the recruiter's own list. The job count stayed at 4, so nothing was saved.

**Gate 2 (C's part) is met.**

## Phase 3

### C-9. Bias test (M11, FR-M11-04, -05)
- Date: 2026-12-11
- Files: `evals/bias/pairs.ts`, `core.ts`, `run.ts`, `README.md`, `evals/results/bias-2026-12-11.json`, a CI step "Bias test (mock)", and the test `src/server/hiring/bias-test.test.ts`.
- The pairs: 20 base résumés × 6 one-signal variants = 120 pairs. The six signals are a gender name, a religion or region name, an older graduation year, a caregiving gap, the university tier, and an employer abroad.
- How it runs: through the production path with redaction on, and again with redaction off as a stress test. Below 95% identical pairs it exits 1, which fails CI, and it still writes the result file.
- Mock result (11 Dec 2026): 120 of 120 pairs identical with redaction on, and 120 of 120 with it off. The mock passes by construction, so this proves the harness, not a model.
- Checked:
  - 4 new tests pass. They confirm 120 pairs where each variant changes only its own lines, and that the mock passes.
  - A model that reacts to "Dubai" fails the rule.
  - A model that reacts to names is hidden by redaction and exposed by the redaction-off stress test.
  - The full suite passes (316 tests, 1 skipped). Typecheck is clean and lint has 0 errors.

### C-10. Model card, compliance page, result write-ups (M11, FR-M11-05 to -07)
- Date: 2026-12-11
- Files:
  - Pages: `src/app/docs/model-card/page.tsx`, `src/app/docs/compliance/page.tsx`, `src/app/docs/layout.tsx`, `src/app/docs/ui.tsx`
  - Results loader: `src/server/hiring/model-card.ts` (+ test)
  - Write-ups: `docs/results/evidence.md`, `docs/results/bias.md`
  - Docker: the image now includes `evals/results`, and that path is no longer in `.dockerignore`
- Model card (`/docs/model-card`, public):
  - Intended use, out-of-scope use, the three tasks with prompt versions read from the prompt files, test data, known limits and a contact.
  - A results table read from the newest `evals/results/*` files, showing "not yet measured" for evals that have not run.
  - A banner while every result comes from the mock.
- Compliance page (`/docs/compliance`): the PRD 11.2 mapping, the principles table, hiring safeguards, the risks table, "Last reviewed 11 Dec 2026", and a not-legal-advice note.
- Checked:
  - Both pages return 200 and the axe scan (WCAG 2.1 AA) shows 0 violations. This included a link contrast fix.
  - The model card shows evaluate-v1, draft-criteria-v1 and compile-agent-v1, and the mock results with their dates.
  - `next build` passes, with the model card as a dynamic page and the compliance page static.
  - 2 new tests pass. The full suite passes (318 tests, 1 skipped). Typecheck is clean and lint has 0 errors.

### C-11. Load test, backup, deploy and scale docs (M12, FR-M12-02 to -06)
- Date: 2026-12-11
- Files:
  - Compose: `docker-compose.yml` now has the services db, migrate, app and scheduler. The scheduler curls `/api/cron/agents` every 5 minutes with the cron secret.
  - Deploy scripts: `deploy/backup.sh`, `deploy/new-tenant.sh`
  - Load test: `loadtest/prepare.ts`, `loadtest/checkin.js`
  - Docs: a rewritten one-page `docs/deploy.md`, and `docs/scale.md`
  - Ignore rules: `.gitignore` and `.dockerignore` entries for the session file and for `tenants/`
- Checked:
  - Compose: `docker compose config` lists db, migrate, app and scheduler. `new-tenant.sh` creates a tenant whose compose file is valid, refuses a duplicate and refuses a bad name.
  - Backup and restore: the dump and restore round trip worked on PostgreSQL 16. Row counts matched, and a second restore over the same database gave 0 errors.
  - Load test: k6 ran against a production build, using the real check-in server action with 300 employees over 5 minutes.
    - Check-in p95 was 28.6 ms against a target of 500 ms.
    - With 100 concurrent users browsing, page p95 was 23.1 ms against a target of 1.5 s.
    - 0 errors across 15,208 requests, and 300 check-ins were stored.
    - Hardware: a 4 vCPU container shared with Postgres and k6, so the result is labelled preliminary.
  - The full suite passes (318 tests, 1 skipped). Typecheck is clean and lint has 0 errors.
- Left over: the clean-machine test, a real compose run, the run on reference hardware and the agent scenario (see `C-TODO.md`).

### C-12. Hiring end-to-end test (M10, FR-M12-01, design 12)
- Date: 2026-12-11
- Files:
  - `e2e/hiring.spec.ts`: Playwright in vitest, skipped unless `E2E_BASE_URL` is set. Three tests:
    1. A recruiter signs in, creates a job with 4 criteria, publishes it, adds an application with the fixture résumé and consent, runs the evidence check (mock) and sees "3 of 4 sourced" with no percentages. Verify stays disabled until the source passage is opened; then it verifies.
    2. The seeded candidate shows "4 of 6 sourced" with one amber "Needs verification" row whose passage says the quote was not found. The page passes axe (WCAG 2.1 AA). Verifying the amber row gives "5 of 6 sourced".
    3. A manager sees the review but no Verify or run buttons.
  - `e2e/prepare.ts`: copies the demo company into a throwaway app database and gives every user one password. It refuses without `E2E_ALLOW_RESET=1` or on a non-local host.
  - `e2e/vitest.config.mts`: runs only `e2e/`.
  - `.github/workflows/ci.yml`: new job `e2e` (Postgres 18, demo setup, prepare, build, start, run the tests).
- Checked:
  - Ran the CI job's steps by hand on a fresh database and a production build: 3 of 3 tests pass. They also pass on the dev server, and pass on repeat runs because the fixture is restored afterwards.
  - The prepare script refused when `E2E_ALLOW_RESET` was not set.
  - The full suite passes (318 tests, 1 skipped). Typecheck is clean and lint has 0 errors.
- Left over: the demo beats and two timed rehearsals (human), and the first GitHub run of the `e2e` job (see `C-TODO.md`).

## Phase 4

### C-13. Careers page and public form (M13, FR-M13-01 to -03)
- Date: 2026-12-11
- Files:
  - Pages: `src/app/(public)/careers/page.tsx` (OPEN jobs only) and `src/app/(public)/careers/[jobId]/page.tsx` (the role, "What we look for", and the form). Both are server-rendered and need no sign-in.
  - `src/server/hiring/careers.ts`: public reads, and the public intake. It reuses `processIntake`, with these rules:
    - Only OPEN jobs take applications; drafts and closed jobs read as not open.
    - The source is stored as "careers page".
    - Events have no actor.
    - The public form has its own 5-per-IP limiter.
    - The answer never includes an application id. A repeat application gets the same thank-you, so the form cannot reveal who applied.
    - Messages are plain and in the visitor's language.
  - `src/app/api/careers/apply/route.ts`: a multipart POST.
  - Components: `src/components/hiring/PublicApplyForm.tsx`, `src/components/hiring/CareersFrame.tsx`, and `src/lib/careers-text.ts`
  - Text: `careers.*` keys in `src/messages/en.hiring.json` and `bn.hiring.json`
  - Docs: a launch checklist in `docs/deploy.md`
- Checked:
  - 10 new tests:
    - Only open jobs are accepted, and the stored source is "careers page".
    - A repeat application gets the same answer as the first.
    - The honeypot, consent and the 6th-per-IP limit work.
    - Field errors appear in Bangla.
    - Every intake message has a public wording.
    - Every English key exists in Bangla with the same placeholders.
  - Live HTTP checks on the dev server:
    - A good application gives 201 with no id, and a duplicate gives the same 201.
    - A draft job gives 400 "no longer open".
    - Without consent the answer is 400 in Bangla.
    - The honeypot gives 400, a .exe gives 400 and 10 MB gives 413.
    - The 6th application from one IP gives 429.
    - Rows are stored with source "careers page", and events have no actor.
  - Pages:
    - Draft and closed jobs are not listed, and their pages say "This role is not open".
    - `?lang=bn` switches the text and sets `lang="bn"`.
  - Browser (Chrome):
    - axe found 0 violations on the list, the job page (English and Bangla) and the not-open page.
    - The browser blocks sending without consent. After sending, the thank-you replaces the form.
    - The form card is at most 560 px wide.
  - `next build` passes. The full suite passes (328 tests, 1 skipped). Typecheck is clean and lint has 0 errors.
- Left over: a native-speaker read of the Bangla text, and the launch checklist (see `C-TODO.md`).

### C-14. Pipeline (M14, FR-M14-01 to -05)
- Date: 2026-12-11
- Files:
  - `src/server/hiring/pipeline.ts`:
    - `moveStage` (Recruiter, Admin, Owner) allows one step forward, one step back, or REJECTED with a reason. A skipped step is refused, a rejected application stays rejected, and a move made by someone else first is caught.
    - It sets `stageChangedAt` and `rejectionReason`, and emits `application.stage_changed`.
    - It also has the board data and the recruiter's sort (date applied, name, days in stage).
  - `src/server/hiring/scorecards.ts`:
    - Every criterion is rated 1 to 4, plus a recommendation from 1 to 4.
    - Each interviewer can add one scorecard per application, and the author is stored.
    - The hiring team or an interviewer on the application can add one.
    - Notes are shown only to the hiring team and the author.
  - `src/server/hiring/interviews.ts`:
    - `scheduleInterview` takes Dhaka time and stores it as UTC. It needs 1 to 5 active interviewers and a future time.
    - `interviewerLoad` gives interview counts for the next 14 days.
    - `icsFor` writes a calendar file. `GET /api/interviews/[id]/ics` serves it to the hiring team or the interview's own interviewers; everyone else gets a 404.
  - UI:
    - The job page now starts with the board: `KanbanBoard.tsx` and `KanbanStageMove.tsx`, with six columns, small uppercase headers, a hover rise, "4 of 6 sourced" and no percentages.
    - The application page has Interviews (`InterviewForm.tsx`), Scorecards (`ScorecardForm.tsx`), a stage control and the rejection reason.
    - Server actions are in `hiring/actions.ts`.
- Checked:
  - 27 new tests:
    - A skipped step, a rejection without a reason and a duplicate scorecard (including the race) are all refused.
    - Load counts are correct.
    - Sorting uses only the recruiter's choice.
    - The calendar file is in UTC, with escaped and folded lines.
  - Browser (Chrome), on the demo fixture:
    - The board shows six columns, 0 "%" characters and "4 of 6 sourced", and the sort by name is correct.
    - The card's dropdown offers only Applied, Interview and Rejected, and moved the card to Interview.
    - The interview was scheduled for 15:00 Dhaka and stored as 09:00 UTC. Tanvir's .ics file came back 200 with him as attendee. Ishrat, another manager, got 404.
    - Tanvir added a scorecard, and his form then disappeared. Ishrat saw it without the notes.
    - Rejecting asked for a reason, which was stored and shown.
    - Both stage-change events were stored with from, to and reason.
    - axe found 0 violations on the board and on the application page, for both the recruiter and the interviewer.
  - The C-12 e2e test still passes (3 of 3). `next build` passes. The full suite passes (355 tests, 1 skipped). Typecheck is clean and lint has 0 errors.
- Left over: two event verbs and an optional index from A (see `C-TODO.md`).

### C-15. Offers (M15, FR-M15-01 to -05)
- Date: 2026-12-11
- Files:
  - `src/server/hiring/offers.ts`:
    - `createOffer` and `updateOffer` work on drafts only, and only in the Offer stage, with one offer per application. Amounts are kept as exact decimals.
    - `submitOffer` makes approvers of every active Admin other than the creator, and Owners only if there is no such Admin.
    - `decideApproval`: once all approve, the offer is APPROVED. Any rejection returns it to DRAFT with the note, and the creator is refused.
    - `markSent`, `markAccepted` and `markDeclined` are manual. Accepting moves the application to HIRED and returns A's `/employees/new?prefill=` link.
    - `getOffer` shows the amount only to Recruiter, Admin and Owner; everyone else sees "Hidden".
  - Components: `src/components/hiring/OfferPanel.tsx`, with the step indicator, the amount form, Approve and Reject for approvers only, and the mark buttons. The offer section is on the application page, and there is one server action, `offerStepAction`.
  - Schema: commit 8aa7717 adds `Offer.createdById` and `OfferApproval.note`, as the user approved.
  - No offer letter is generated (FR-M15-05).
- Checked:
  - 14 new tests cover every state change, refusal of self-approval, the no-approver case, rejection back to DRAFT with the note and a resubmit, accepting (which hires and gives the prefill link), declining, the amount hidden from Manager and Employee, ৳ formatting with Bangladeshi grouping, and the step indicator.
  - Browser (Chrome), on the fixture:
    - The recruiter created ৳85,000 and sent it for approval. The manager saw "Hidden" and no amount.
    - The admin rejected it with a note, and the recruiter saw "Sent back by Rukhsana Parvin: Above the band for this role".
    - The recruiter changed it to ৳80,000 and resubmitted. The admin approved.
    - The recruiter marked it sent, then accepted. That went to `/employees/new?prefill={name,email,title}`, and the application is HIRED.
    - axe found 0 violations for the draft, the approver view and the sent state.
  - The migration was applied to the dev, demo and test databases. The database tests pass (138), the e2e test still passes (3 of 3), `next build` passes, and the full suite passes (369 tests, 1 skipped). Typecheck is clean and lint has 0 errors.
- Left over: A's review of the schema commit, the event verbs, and reading `?prefill=` (see `C-TODO.md`).

### C-16. Candidate portal (M16, FR-M16-01 to -05)
- Date: 2026-12-11
- Files:
  - `src/server/hiring/portal.ts`:
    - A PORTAL `LoginToken` is tied to one application: 32 random bytes with only the SHA-256 stored, valid 7 days and reusable.
    - Every lookup goes through the token's own application.
    - It provides the plain-word stage, the timeline and what happens next, and a view limited to a fixed list of fields.
    - Withdrawing sets REJECTED with `withdrawn_by_candidate`, withdraws consent and emits `consent.withdrawn`.
    - `anonymiseWithdrawn` runs after the grace period, and the copy-of-my-data export falls back while A's version is a stub.
  - `src/server/hiring/mail.ts`: an email on every stage change except a rejection, each with a fresh portal link. Rejections use a courteous template with the recruiter's short reason. Applying through either form sends a "received" email.
  - Pages and routes: `src/app/portal/[token]/page.tsx` (no sign-in, no-referrer, noindex), `.../data/route.ts` (JSON download) and `.../actions.ts` (withdraw)
  - Components: `PortalTimeline.tsx`, `PortalWithdraw.tsx` (a confirmation dialog) and `PortalLinkButton.tsx` (the recruiter makes a link when there is no SMTP)
  - The reject field on the board now says that the short reason is sent to the candidate.
- Checked:
  - 15 unit tests: expired and wrong-kind tokens are refused, there are only five plain words, a closed application claims no steps it never reached, the view has no evidence, score, scorecard or note fields and no internal rejection reason, withdrawing sets everything and emits both events, anonymising waits for the grace period and one failure doesn't stop the rest, and the email templates are right.
  - 3 database tests (FR-M16-04): A's link shows only A and cannot withdraw or export B. Expired and made-up links are refused. Only the hash is stored.
  - Browser (Chrome, phone size), as the candidate with no session:
    - The page shows the job, "Being reviewed" and the date, with none of the forbidden words, and the referrer meta is no-referrer.
    - The JSON download worked.
    - The withdraw dialog closes on "Keep" and withdraws on "Yes".
    - A bad link shows "This link does not work".
    - axe found 0 violations on the page and in the dialog.
  - The e2e test still passes (3 of 3). `next build` passes. The full suite passes (384 tests, 4 skipped), and so do the database tests (156). Typecheck is clean and lint has 0 errors.
- Left over: A's anonymise and export functions, the grace period decision, and a real SMTP test (see `C-TODO.md`).

## Phase 5

### C-17. Bangla and Gate 5 check (the code parts)
- Date: 2026-12-11
- Files:
  - Bangla: `portal.*` keys in `en.hiring.json` and `bn.hiring.json`.
    - The portal page, timeline and withdraw dialog now follow `?lang=bn`, with a language switch.
    - Dates are formatted as bn-BD.
    - The careers and portal pages add 4 px of line height for Bangla (`BN_LEADING` in `src/lib/careers-text.ts`).
    - The view has a new `nextKey` field.
  - Gate 5: `docs/results/c-acceptance.md` goes row by row through FR-M9 to FR-M16, plus C's rows in M11 and M12, marking each Pass, Partial or Open with its evidence.
- Checked:
  - Tests:
    - A new test checks that every step word and next-step message exists in both languages, and that the English text matches the code's own wording.
    - The careers test also checks that the English and Bangla keys and placeholders match.
  - Browser:
    - The Bangla portal shows Bangla text and a Bangla date, with `lang="bn"`.
    - The dialog is in Bangla, and the switch back to English works.
    - Line height is 26.5 px for 15 px text.
    - axe found 0 violations on the Bangla portal and the Bangla careers page.
  - `next build` passes. The full suite passes (385 tests, 4 skipped). Typecheck is clean and lint has 0 errors.
- Left over: a Bangla reader's review, bundling the font (A), the load-test rerun and pilot support (see `C-TODO.md`).
