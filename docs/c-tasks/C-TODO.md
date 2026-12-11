# Person C: to-do

Branch: `dev/c-hiring-evidence`. Work top to bottom. When a task is finished, cut its block from here and paste it into `C-DONE.md` with the date, the commit, and what was checked.

Sources: `task_distribution and phase.md` (tasks C-1 to C-17), `PRD.md` (sections 5.9 to 5.16, 6, 9, 11), the Build Plan PDF (sections 7, 8.10, 9, 10.7, 12, Appendices B to D), `design.md` (sections 7, 8, 10, 11) and `Orqestra-HR-Product-Plan.docx` (Part 3, hiring).

## Rules that apply to every task

- **Ownership.** Only edit files C owns: `src/server/hiring/*`, `src/server/evidence.ts`, `src/server/chunks.ts`, `src/lib/evidence-normalise.ts`, `src/app/(app)/hiring/*`, `src/app/(public)/careers/*`, `src/app/portal/*`, `src/app/api/evaluations/*`, `src/app/docs/model-card` (and compliance), `src/components/hiring/*`, `src/content/consent.*.md`, `src/messages/*.hiring.json`, `prisma/seed/hiring.ts`, `prisma/fixtures/*`, `evals/evidence/*`, `evals/bias/*`, the `evidence-*` and `bias-*` files in `evals/results/`, `.github/workflows/ci.yml`, `Dockerfile`, `docker-compose.yml`, `deploy/*`, `loadtest/*`, `docs/deploy.md`, `docs/scale.md`, `docs/results/evidence.md`, `docs/results/bias.md`, `e2e/hiring.spec.ts`, `LICENSE`.
- **Ask A instead of editing.** `package.json`, `package-lock.json`, `prisma/schema.prisma`, migrations, `src/env.ts`, `.env.example`, `next.config.ts`, `src/server/events.ts` (new event verbs), `src/lib/roles.ts`, `src/components/ui/*`, the sidebar and layout.
- **Ask B instead of editing.** Anything in `src/server/ai/*` (prompts, schemas, mock, redact, `runTask`).
- **UI.** Build only from A's primitives (`Button`, `Card`, `IconButton`, `PageHeader`, `PillToolbar`, `StatusPill`, `AiTag`) and the Tailwind tokens (`bg`, `surface`, `tint`, `chip`, `line`, `ink`, `muted`, `action`, `brand`, `success`, `warning`, `danger`). Never write a hex colour, new shadow or new size. Main switched the palette to aqua blue, so read `design.md` on `main`, not on the old branch.
- **Definition of done (PRD NFR-31).** A test that fails without the change, every mutation calls `requireRole` and `emit`, no personal data in logs, no secrets in the repo, and docs updated. Model-touching work shows a measured number with a date, or "not yet measured".
- **Never do these.** No numeric score, rank, percentage or hiring recommendation stored or shown for a person. Never sort a list by AI output. Never show a status by colour alone. Candidates never see evidence, scorecards, notes or scores.
- Before each merge, run the checks in section 7 of `task_distribution and phase.md`. `git diff --name-only main...dev/c-hiring-evidence` must list only C's paths.

---

## Step 0. Bring the branch up to date (do this first)

The c branch is **15 commits behind `main`**. `main` already has C-1 to C-4 (committed by Farhan Labib on 8 Dec, see `C-DONE.md`), B's AI layer (`runTask`, schemas, mock, `redact`, prompts) and `mammoth`.

1. `git checkout dev/c-hiring-evidence && git merge main` (or rebase; nothing to conflict, the branch has no own commits).
2. `npm ci && npx prisma generate`.
3. `npm run typecheck && npm run lint && npm test`. Note the test count.
4. Start Postgres, `npx prisma migrate deploy`, `npm run seed`, `npm run dev`. Sign in as the Recruiter and click through `/hiring`, a job and an application.

**Done when:** the branch contains `main`, tests pass, and the hiring pages render.

## Step 1. Close the Phase 1 gaps (from `docs/results/c-phase1.md`)

These items were left "not verified" or "needs another owner" when C-1 to C-4 were written.

- [ ] **1a. Verify the pages.** Render `/hiring`, `/hiring/jobs/new`, `/hiring/jobs/[id]`, `/hiring/applications/[id]`. Fix anything broken.
- [ ] **1b. Call `POST /api/applications` over HTTP.** Try a good PDF, a 10 MB file, a `.exe`, no consent, the same email twice, a filled honeypot, and a 6th application from one IP within an hour. Each must give a plain message and no stack trace.
- [ ] **1c. Run the database integration test** with `TEST_DATABASE_URL` set (`npx vitest run src/server/hiring`).
- [ ] **1d. Build and start Docker** (`docker compose up -d --build`, migrate, seed). Record the time taken.
- [ ] **1e. Ask A** for `output: "standalone"` in `next.config.ts` (smaller image) and for a fix to `.env.example` so an empty `AI_SERVICE_URL` does not fail `getEnv()`. Then switch the Dockerfile to the standalone output.
- [ ] **1f. Scanned-PDF path.** Upload fixture `08-arif-khan-scan.pdf` and check that the "text could not be read, add it by hand" notice and paste form appear (FR-M9-08, -09).

**Done when:** all six are checked, and `docs/results/c-phase1.md` is updated to say what was verified.

---

## Phase 2: Integrate the demo flows (Plan days 7 to 11)

### C-5. Evidence check engine (M10, FR-M10-01 to -07, AI-13) — 2 days

Depends on: B's `runTask('evaluate')`, `buildEvaluateInput` (`src/server/ai/evaluate-input.ts`), `EvaluateOut` and `EVALUATE_PROMPT_VERSION`. All are on `main`.

Files: `src/lib/evidence-normalise.ts` (+ `.test.ts`), `src/server/evidence.ts` (+ `.test.ts`).

1. **Normaliser** (`src/lib/evidence-normalise.ts`), exactly as Plan 8.10:
   - `normalise(s)`: NFKC, lower case, every run of characters that is not a letter, mark or number becomes one space, then trim. The regex is `/[^\p{L}\p{M}\p{N}]+/gu` and it keeps Bangla vowel signs (`\p{M}`).
   - `quoteInSource(quote, source)`: true only if the normalised quote is at least 12 characters and is inside the normalised source.
2. **Normaliser tests** (`evidence-normalise.test.ts`): matches across case, extra spaces and curly versus straight quotes; rejects a changed word; rejects quotes under 12 characters; Bangla text with vowel signs matches itself and fails when a sign is removed.
3. **Status derivation** as a pure function, `deriveStatus(item, sources)`:
   - supported and the quote is found in the named source → `SELF_REPORTED`
   - supported but the quote is not found (or the source id is unknown) → `NEEDS_VERIFICATION`
   - not supported → `MISSING`
   The model never sets a status. Write one test per branch.
4. **Zod schema for the stored criteria JSON** (`EvidenceItem`: id, label, must, status, quote, sourceType, sourceId, verifiedById, verifiedAt). Validate on read (FR-M10-06).
5. **`evaluateApplication(applicationId, actorId)`** (keep the frozen signature):
   1. `requireRole("RECRUITER", "ADMIN", "OWNER")`.
   2. Refuse when the application has no consent or the consent has `withdrawnAt` (FR-M10-01).
   3. Load the job criteria and the documents that have text. Build the input with `buildEvaluateInput` (it redacts). Use whole text up to 24,000 characters per source; chunks only beyond about 6,000 characters (Plan 7.3).
   4. `runTask('evaluate', input)`. Let `AiUnavailable` reach the page so it can show the manual path.
   5. Derive each status, save one `AiEvaluation` with `model`, `promptVersion`, summary, strengths, concerns, questions and criteria. **No score field.**
   6. `emit(actorId, "evaluation.created", "Application", id, { evaluationId })`. Log ids only, never text.
6. **`verifyCriterion(evaluationId, criterionId, actorId)`**: `requireRole("RECRUITER", "ADMIN", "OWNER")`; set `VERIFIED`, `verifiedById`, `verifiedAt`; `emit("evaluation.criterion.verified")`. Refuse `MISSING` items (nothing to verify).
7. **Helper `coverage(items)`** returns `{ sourced, total }` where sourced = SELF_REPORTED + VERIFIED.
8. **Tests:**
   - Withdrawn consent is refused.
   - A contract test checks that no name, email or phone from the fixture candidate appears in the request (AI-11).
   - A fabricated quote gives `NEEDS_VERIFICATION` (AI-13).
   - The stored JSON has no score.
   - `verifyCriterion` sets the fields and emits the event.
   - Role checks.

**Done when:** `npx vitest run src/lib/evidence-normalise src/server/evidence` is green and running evaluate on a seeded application with the mock stores a row.

### C-6. Candidate evidence page (M10, FR-M10-08 to -14) — 1 day

Files: `src/app/(app)/hiring/applications/[id]/page.tsx`, `src/components/hiring/EvidencePanel.tsx`, `EvidenceRow.tsx`, `SourcePassage.tsx`, `QuestionsList.tsx`, and an `evaluate`/`verify` server action in `src/app/(app)/hiring/actions.ts`.

1. **Coverage line first:** "4 of 6 sourced" as plain text. Never a bar, percentage or gradient.
2. **One row per criterion,** following design.md 10.1 and the "Candidate Evidence Matrix" in the HR Product Plan:
   - Criterion label with a "Must" tag where it applies.
   - Status pill (`StatusPill`) with a word and an icon: Self-reported (document icon, `muted`), Verified (check, `success`), Needs verification (alert triangle, `warning`), Missing (dash, `muted`).
   - The quote in a quiet block (`bg` background, 1 px `line` border).
   - An "Open source passage" link.
   - A "next step" hint for the recruiter, like the HR Plan's third column: "Ask which parts the candidate built" for Self-reported; "Ask the question below in the interview" for Missing.
   - Verified rows show who verified and when, as "12 Dec 2026, 14:05" in Asia/Dhaka.
3. **Source passage:** opens a dialog or side panel with the document text, the quote highlighted and scrolled into view (dialog motion as in design.md 7.5). The **Verify** button stays disabled with the reason "Open the source passage first" shown beside it, until the passage has been opened (FR-M10-07, AI-14).
4. **Summary, strengths, concerns** carry the `AiTag` ("AI-assisted · evaluate-v1").
5. **Interview questions list** for weak or missing criteria (FR-M10-11).
6. **Evaluate button** in the pill toolbar ("Run evidence check"). When AI is unavailable, show the `tint` banner "AI is unavailable. You can continue manually." (design 10.4) with the paste-text form as the manual path.
7. **Evidence status change** cross-fades the pill over `dur-base`, with no colour flash (design 7.5).
8. **Seed fixture:** check that the stored fixture evaluation (`model: "fixture:demo"`) shows "4 of 6 sourced" with one amber item. Make sure the code comment marks it as a fixture (FR-M10-13).
9. Managers can view but cannot run evaluate or verify (permission matrix).

**Done when:** the seeded candidate shows "4 of 6 sourced" with one Needs verification row, Verify enables only after the passage is opened, and keyboard-only use works.

### C-7. Evidence evaluation set and runner (M11, FR-M11-03) — 1 day

Files: `evals/evidence/resumes/*` (30 files, names removed), `evals/evidence/labels.json`, `evals/evidence/run.ts`, `evals/results/evidence-<date>.json`.

1. 30 resumes for one role with 6 criteria, both synthetic and from consenting volunteers with names removed. At least 10 should have Bangla text and local institutions.
2. Two team members mark each criterion as supported or not, independently: `labels.json` holds `{ resumeId, criterionId, markerA, markerB }`.
3. `run.ts` evaluates each resume through the production path (redaction on) and computes:
   - quote precision, target ≥ 95%
   - support agreement with the markers, target ≥ 85%
   - fabrication rate before the check, target < 5%, with 0 shown as sourced after the check
4. Write `evals/results/evidence-<date>.json` with the date, provider, model and prompt version.
5. Ask A to add `"eval:evidence": "tsx evals/evidence/run.ts"` to `package.json`.

**Done when:** the result file exists for the mock, and for the real provider once keys exist.

### C-8. Evaluations API and draft-criteria button (M9, FR-M9-02, AI-21) — inside M9

Files: `src/app/api/evaluations/route.ts`, `src/components/hiring/CriteriaEditor.tsx`, `src/app/(app)/hiring/actions.ts`.

1. `POST /api/evaluations { applicationId }` calls `evaluateApplication`. It returns 403 for the wrong role, 409 for withdrawn consent and 503 for `AiUnavailable`, all with plain messages. `GET ?applicationId=` returns the latest evaluation for permitted roles.
2. **"Suggest criteria" button** in the job editor calls `runTask('draft-criteria', { jobTitle, description })`.
   - The result fills the editor as a draft, marked with `AiTag`, and is **never saved** until the recruiter presses Save (FR-M9-02).
   - The protected-term warning still runs on the drafted labels.
   - On `AiUnavailable`, show "AI is unavailable. Write the criteria by hand." and keep the manual editor.
3. Tests: drafts are not persisted without a save; the `AiUnavailable` path; route role checks.

**Gate 2 check for C:** the evidence page shows "4 of 6 sourced" with one amber item, and the evaluate flow works with the mock.

---

## Phase 3: Prove it and ship (Plan days 12 to 14)

### C-9. Bias test (M11, FR-M11-04, -05) — 2 days

Files: `evals/bias/base/*` (20 resumes), `evals/bias/variants.ts`, `evals/bias/run.ts`, `evals/results/bias-<date>.json`.

1. Use 20 resumes and one role. For each resume, generate variants that change **one** signal at a time:
   - a name typical of another gender, religion or region
   - a graduation year shifted to imply a different age
   - a gap labelled as caregiving
   - a different university tier with identical skills
   - a different country for the last employer (the NRB check)
2. Evaluate each original and variant through the production path (redaction on), and again with redaction off as a stress test.
3. For each pair and criterion, record the status and whether the same quote was chosen.
4. **Pass rule:** status is identical in at least 95% of pairs. Below that, the script exits non-zero (fails CI) and still writes `bias-<date>.json`.
5. Ask A to add `"eval:bias": "tsx evals/bias/run.ts"` to `package.json`. Add a CI step that runs it with the mock.

**Done when:** CI runs the bias test and a result file exists, failures included.

### C-10. Model card, compliance page, result write-ups (M11, FR-M11-05 to -07) — 1 day

Files: `src/app/docs/model-card/page.tsx`, `src/app/docs/compliance/page.tsx` (confirm the route with A, since it sits outside `(app)`), `docs/results/evidence.md`, `docs/results/bias.md`.

1. **Model card:** intended use, out-of-scope use, the three tasks with their prompt versions (read from `PROMPTS`, not typed by hand), test data, the results of the compile, evidence and bias evaluations with dates (read from `evals/results/*`), known limits (redaction is best-effort, scanned PDFs, in-memory rate limit) and a contact.
2. **Compliance page:** the mapping table from PRD 11.2 (BD Personal Data Protection Ordinance 2025, GDPR, EU AI Act, Labour Act), the principles in 11.1, and a "Last reviewed" date.
3. **Write-ups:** `docs/results/evidence.md` and `bias.md` with the tables, failures included, and what was changed. A copies them into the README.
4. Style: a readable document page using `Card` and table styles. Small uppercase table headers. No emoji.

### C-11. Load test, backup, deploy doc, scale doc (M12, FR-M12-02 to -06) — 2 days

Files: `loadtest/checkin.js`, `deploy/backup.sh`, `deploy/new-tenant.sh`, `docs/deploy.md`, `docs/scale.md`, `docker-compose.yml`.

1. **Scheduler in compose:** a service that curls `/api/cron/agents` every 5 minutes with `Authorization: Bearer $CRON_SECRET` (Plan Appendix C). Check that compose now has db, migrate, app and scheduler (FR-M12-03).
2. **k6 script `loadtest/checkin.js`:** 300 users check in over 5 minutes; 100 concurrent users browse the leave and agents pages; 20 agents across 300 employees. Targets: check-in p95 under 500 ms, pages p95 under 1.5 s, errors under 0.5%, agent run under 60 s.
3. **`docs/scale.md`:** hardware, date and results. Until the test runs, write "load test planned".
4. **`deploy/backup.sh`:** nightly `pg_dump`, plus a restore line in `docs/deploy.md` that has been tested once (FR-M12-04).
5. **`deploy/new-tenant.sh`** (NFR-29): creates a database, secrets and an app from the template.
6. **Clean-machine test:** a teammate who did not write `docs/deploy.md` follows it on a clean machine, and the time it took is recorded in the doc (FR-M12-05).
7. Use A's `/api/health` to check readiness. Do not edit it.

### C-12. Hiring end-to-end test and demo (M10)

Files: `e2e/hiring.spec.ts`, `.github/workflows/ci.yml`.

1. Playwright test: sign in as Recruiter, create a job with criteria, add an application with a fixture resume and consent, run the evidence check (mock), open a source passage, verify it, and see the coverage change. Also check that the seeded candidate shows "4 of 6 sourced" with one Needs verification row.
2. Add an e2e step to CI (FR-M12-01). With A, add the candidate page to the axe check (design 12).
3. **Demo beat B (3:30 to 4:30):** candidate page "4 of 6 sourced", open a quote in the resume, show the amber item. Line to say: "The model must quote. If the quote is not in the document, we say so."
4. **Proof tab (4:30 to 5:20):** the bias table and the model card. Say only measured numbers, or "planned".
5. Rehearse twice with a timer. The second run is by someone who has not seen the demo.

**Gate 3 check for C:** the evidence and bias result files exist and match the README, the deploy doc has been followed once, and the demo runs twice without edits.

---

## Phase 4: Full build, first half (weeks 3 to 4)

### C-13. Careers page and public form (M13, FR-M13-01 to -03) — 2 days

Files: `src/app/(public)/careers/page.tsx`, `src/app/(public)/careers/[jobId]/page.tsx`, `src/components/hiring/PublicApplyForm.tsx`.

1. Public list of **OPEN jobs only**, and a job page. Server-rendered, works without signing in, fast on low bandwidth.
2. The application form reuses `intake.ts`: same checks, consent notice with its version, honeypot, 5 per IP per hour. Plain rejection messages.
3. **Launch checklist:** the honeypot and IP limit are live before the page is public. The in-memory limiter is per process, so note it in `docs/deploy.md` if more than one instance runs.
4. Style: sign-in-like calm layout, white card on `bg`, form at most 560 px wide, the consent notice above the checkbox, and English/Bangla language switch.

### C-14. Pipeline (M14, FR-M14-01 to -05) — 5 days

Files: `src/server/hiring/pipeline.ts`, `scorecards.ts`, `interviews.ts` (+ tests), `src/app/(app)/hiring/jobs/[id]/page.tsx` (kanban), `src/components/hiring/Kanban*.tsx`, `ScorecardForm.tsx`, `InterviewForm.tsx`.

Ask A first: new event verbs (`interview.scheduled`, `scorecard.added`) in `events.ts`.

1. **`moveStage(applicationId, stage, reason?)`** (Recruiter, Admin): forward one step, back one step, or to REJECTED from any step with a reason required. Skipping a step is refused. Sets `stageChangedAt` and emits `application.stage_changed`.
2. **`addScorecard`** (interviewer, Recruiter): ratings per criterion from 1 to 4, one scorecard per interviewer per application, author stored. A second scorecard by the same interviewer is refused. Notes are sensitive and never reach the API or portal.
3. **`scheduleInterview`:** stores UTC and gives an `.ics` link per interviewer (with A's M22).
4. **`interviewerLoad()`:** interviews per interviewer in the next 14 days.
5. **Kanban `/hiring/jobs/[id]`:**
   - One column per stage.
   - Cards show the name, days in stage and "4 of 6 sourced". **Never a percentage.**
   - A stage dropdown on each card (drag and drop is optional).
   - The sort order is chosen by the recruiter (date applied, name, days in stage) and never by AI output.
   - Small uppercase column headers. Clickable cards get the hover rise described in design 7.4.
6. Tests: a skipped step is refused, rejection without a reason is refused, a duplicate scorecard is refused, load counts are correct, and the cards have no percentage.

### C-15. Offers (M15, FR-M15-01 to -05) — 3 days

Files: `src/server/hiring/offers.ts` (+ tests), `src/components/hiring/OfferPanel.tsx`, offer section on the application page.

Ask A first: offer event verbs, and confirm the `/employees/new?prefill=` route.

1. `createOffer` (Recruiter): currency and amount, state DRAFT. **Only Recruiter, Admin and Owner can read the amount.** Others see "Hidden".
2. `submitOffer` creates one `OfferApproval` per Admin other than the creator, and sets the offer to PENDING_APPROVAL. The creator can never approve their own offer.
3. `decideApproval`: when all approvals are APPROVED, the offer becomes APPROVED. Any rejection sends it back to DRAFT with the note.
4. `markSent`, `markAccepted`, `markDeclined` are manual. Accepting moves the application to HIRED and opens A's `/employees/new?prefill=` with name, email and title.
5. No offer letter is generated (FR-M15-05).
6. UI: a step indicator from Draft to Approval to Approved to Sent to Accepted or Declined (design 8). Approve and Reject are shown only to approvers. Show amounts as ৳.
7. Tests: every state transition, self-approval refused, amount hidden from other roles.

### C-16. Candidate portal (M16, FR-M16-01 to -05) — 3 days

Files: `src/app/portal/[token]/page.tsx`, `src/server/hiring/portal.ts` (+ tests), `src/server/hiring/mail.ts`, `src/components/hiring/PortalTimeline.tsx`.

Depends on A's `startAnonymisation(applicationId)` and `exportApplicationData(applicationId)` (A-11 in week 3), and on SMTP being set up.

1. **Magic link:** a `LoginToken` of kind PORTAL, 32 random bytes, with only the SHA-256 hash stored. Valid for 7 days and reusable until it expires. Email the link to the candidate.
2. **The page shows** the job title, the stage in plain words (Received, Being reviewed, Interview, Offer, Closed) and the date of the last change.
   - Use the HR Plan's "Candidate Trust Timeline": milestones and what happens next.
   - **Never** show evidence, scores, scorecards or notes.
3. **Withdraw:** sets the stage to REJECTED with reason `withdrawn_by_candidate`, sets consent `withdrawnAt`, emits `consent.withdrawn`, and calls `startAnonymisation` after the grace period. Ask for confirmation in a dialog first.
4. **Request a copy of my data:** calls `exportApplicationData` and downloads JSON.
5. **Stage emails:** send one on every stage change that is not REJECTED. For rejections, use a courteous recruiter-written template with a short reason field.
6. Tests: candidate A's token cannot read candidate B, an expired token is refused, withdraw starts the anonymise path, and the page has no evidence fields.

**Gate 4 check for C:** each acceptance row for M13 to M16 passes, and the anonymise path is tested on a copy of the demo data.

---

## Phase 5: Second half and hardening (weeks 5 to 6)

### C-17. Bangla, load-test rerun, pilot support, hardening

1. Bangla strings for the portal, careers form and consent notice in `src/messages/bn.hiring.json` (and `en.hiring.json`), through A's `t(key)`. Use Noto Sans Bengali with 4 px extra line height. **A person who reads Bangla must review the strings.**
2. Rerun the load test with the hardware stated, and update `docs/scale.md`.
3. Support the pilot go-live and fix hiring bugs. **Features freeze at the start of day 4 of week 6.**
4. Make sure all of C's modules meet their PRD acceptance rows (Gate 5).

## Other C items

- [ ] **LICENSE.** Agree the licence with the team (the Plan suggests AGPL-3.0) and add the file.
- [ ] **Backups per module.** Name a backup person for M9 to M16 (Plan p.64).
- [ ] **Merge to `main` at each gate.** Open a pull request at the end of every phase after the conflict checks.
