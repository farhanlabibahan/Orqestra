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

## Step 1 leftovers (blocked, not on C)

- [ ] **1d. Docker build and compose run.** Could not run from Claude's environment (Docker Hub rate limit, mirror blocked). Run `docker compose up -d --build` on your machine and record the time in `docs/deploy.md`.
- [ ] **1e. Ask A** for `output: "standalone"` in `next.config.ts` and for a committed `.env.example` (it is missing from the repo, so the CI env-doc check passes on nothing). Then switch the Dockerfile to the standalone output.

---

## Phase 2: Integrate the demo flows (Plan days 7 to 11)

### C-7 leftovers

- [ ] **Human marking.** Two team members fill `markerA` and `markerB` in `evals/evidence/labels.json`, working independently. The steps are in `evals/evidence/README.md`.
- [ ] **Real provider run.** Once model keys exist, run `AI_PROVIDER=<provider> npx tsx evals/evidence/run.ts --write`.
- [ ] **Ask A** to add `"eval:evidence": "tsx evals/evidence/run.ts"` to `package.json`.

**Gate 2 check for C:** done on 2026-12-11. The evidence page shows "4 of 6 sourced" with one amber item, and the evaluate flow works with the mock. Open the Phase 2 pull request to `main` when the team is ready.

---

## Phase 3: Prove it and ship (Plan days 12 to 14)

### C-9 leftovers

- [ ] **Real provider run.** Run the bias test with the real provider once keys exist (`AI_PROVIDER=<provider> npx tsx evals/bias/run.ts --write`). Put the table in `docs/results/bias.md`, with any failures and what was changed.
- [ ] **Ask A** to add `"eval:bias": "tsx evals/bias/run.ts"` to `package.json`.

### C-10 leftovers

- [ ] **Contact address.** Add a real contact address to the model card once the team picks one. The page currently points to the project repository.
- [ ] **Update after real runs.** After the human marking and the real-model runs, rewrite `docs/results/evidence.md` and `bias.md` and bump the card's version and date. The tables on the page update on their own from `evals/results`.

### C-11 leftovers

- [ ] **Clean-machine deploy test.** A teammate who did not write `docs/deploy.md` follows it on a clean machine and fills in the table at the end of it, with the time taken.
- [ ] **Compose run.** Run `docker compose up -d --build` once (db, migrate, app, scheduler), then test the backup and restore lines through `docker compose exec`. This could not run in Claude's environment.
- [ ] **Load test on reference hardware.** Re-run it on the Plan's hardware (1 vCPU and 2 GB for the app, plus a small Postgres) and update `docs/scale.md`.
- [ ] **Agent scenario.** Add it to the load test once B's `runDueAgents` runs real agents.

### C-12 leftovers (the code part is done, see C-DONE)

- **Demo beat B (3:30 to 4:30), human:** candidate page "4 of 6 sourced", open a quote in the resume, show the amber item. Line to say: "The model must quote. If the quote is not in the document, we say so."
- **Proof tab (4:30 to 5:20), human:** the bias table and the model card. Say only measured numbers, or "planned".
- **Rehearse twice with a timer, human.** The second run is by someone who has not seen the demo.
- **For A:** axe's experimental rule `label-content-name-mismatch` flags the app shell's avatar button (it shows initials but is named "Account menu"). The e2e test disables that one rule; A can rename the button or keep it that way.
- **Watch:** the new CI job `e2e` has not run on GitHub yet. It ran locally step by step; check its first run after the push.

**Gate 3 check for C:** the evidence and bias result files exist and match the README, the deploy doc has been followed once, and the demo runs twice without edits.

---

## Phase 4: Full build, first half (weeks 3 to 4)

### C-13 leftovers (the code part is done, see C-DONE)

- **Before going public:** follow the checklist in `docs/deploy.md` ("Before the careers page is public"): `DEMO_ENABLED=0`, `X-Forwarded-For` from the proxy, and one instance.
- **Bangla review:** the Bangla page text in `src/messages/bn.hiring.json` was written by Claude. A native speaker should read it once.
- **No-JavaScript fallback:** the form needs JavaScript to send. The pages themselves are server-rendered.

### C-14 leftovers (the code part is done, see C-DONE)

- **For A, in `events.ts`:** add the verbs `interview.scheduled` and `scorecard.added`. The code already calls them through `emitHiring`, which skips verbs that `events.ts` does not list yet, so they start working as soon as A adds them. No C change is needed.
- **For A, optional, in the schema:** a unique index on `Scorecard(applicationId, interviewerId)`. One scorecard per interviewer is enforced now in a serializable transaction; the index would make it a database rule too.
- **With A's M22:** if A builds a shared calendar helper, switch `icsFor` in `interviews.ts` to it. The current file is standard iCalendar in UTC.
- **Drag and drop** on the board was optional and is not built; the stage dropdown does the job.

### C-15 leftovers (the code part is done, see C-DONE)

- **For A, review:** commit 8aa7717 adds two nullable columns, `Offer.createdById` and `OfferApproval.note`, with migration `20261211184519_offer_creator_and_note`. The user approved adding them in a separate commit for A to review.
- **For A, in `events.ts`:** add the verbs `offer.created`, `offer.updated`, `offer.submitted`, `offer.approval.decided`, `offer.sent`, `offer.accepted` and `offer.declined`. The code already emits them through `emitHiring`.
- **For A, on `/employees/new`:** read `?prefill=`, which is URL-encoded JSON `{"name","email","title"}`. Accepting an offer goes there now; the page does not read the parameter yet.
- **Note:** resubmitting a rejected offer replaces the old approval rows, so only the latest rejection note is kept. The event log will keep history once A adds the verbs.

### C-16 leftovers (the code part is done, see C-DONE)

- **From A (M17):** `startAnonymisation` and `exportApplicationData` in `src/server/rights` are still stubs.
  - Download: until A's export exists, the portal falls back to a basic copy of what the candidate gave us.
  - Anonymisation: `anonymiseWithdrawn()` in `portal.ts` calls `startAnonymisation` for withdrawals older than the grace period. A or B should call it from the daily retention job (`runRetention`). Until the stub is replaced it reports those applications as failed and changes nothing.
- **Grace period:** set to 7 days (`WITHDRAW_GRACE_DAYS`) because the PRD leaves it open (OQ-08). Confirm with the team.
- **SMTP:** emails go out only when `SMTP_URL` is set. Without it nothing is sent, and the recruiter can use "Get candidate portal link" on the application page. Send one real email once SMTP is configured.
- **Gate 4:** test the anonymise path on a copy of the demo data once A's `startAnonymisation` exists.

**Gate 4 check for C:** each acceptance row for M13 to M16 passes, and the anonymise path is tested on a copy of the demo data.

---

## Phase 5: Second half and hardening (weeks 5 to 6)

### C-17 leftovers (the code part is done, see C-DONE)

- **Bangla review, human:** a person who reads Bangla must review every value in `src/messages/bn.hiring.json` (careers and portal).
- **Font, for A:** `Noto Sans Bengali` is in the font stack in `globals.css`, but no font file is bundled. A can add it to `public/fonts`. The extra 4 px line height for Bangla is already applied on the careers and portal pages.
- **Load-test rerun:** rerun on the reference hardware with the agent scenario and update `docs/scale.md` (see the C-11 leftovers).
- **Pilot support, human and time-bound:** support the go-live and fix hiring bugs. Features freeze at the start of day 4 of week 6.
- **Gate 5:** the row-by-row check is in `docs/results/c-acceptance.md`. The rows marked Partial or Open there are the remaining work.

## Other C items

- [ ] **LICENSE.** Agree the licence with the team (the Plan suggests AGPL-3.0) and add the file.
- [ ] **Backups per module.** Name a backup person for M9 to M16 (Plan p.64).
- [ ] **Merge to `main` at each gate.** Open a pull request at the end of every phase after the conflict checks.
