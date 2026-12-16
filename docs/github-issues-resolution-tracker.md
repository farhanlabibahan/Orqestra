# GitHub issues resolution tracker

Repository: `farhanlabibahan/Orqestra` · baseline `main` at `0f698c9` · inventory taken 16 Dec 2026.

25 open issues (#5–#29), all opened by `farhanlabibahan` on 16 Dec 2026, no labels, milestones, assignees, comments or linked PRs. Most issues contain only a title and a screenshot; the screenshots were read for this inventory. Closed items #1–#4 are merged PRs, not issues.

Workflow per issue: investigate → plan → approval → implement → verify → report → closure approval → comment and close. Nothing is committed, pushed or closed without separate approval.

Ownership note (team rule): package.json, prisma schema and `src/server/events.ts` normally go through person A; `src/server/ai` through person B. Plans flag cross-owner changes.

## Implementation order

Grouped by dependency; earlier groups unblock later ones.

| Order | Group | Issues | Why here |
|---|---|---|---|
| 1 | Stale Prisma client crashes sign-in | #16, #11 | Blocks signing in at all on an updated checkout; every other manual check depends on it. |
| 2 | First-run setup and database connection | #15, #13, #14, #7, #6 | Setup loop and a stuck stored database URL block reaching the app. |
| 3 | AI provider connection | #12, #8 | Model listing and local/mock AI; needed before Agents (#24) and hiring AI (#25). |
| 4 | Authentication and recovery | #29, #10, #23, #5 | Sign-in mismatch, password recovery, reset delivery without SMTP, demo logins. |
| 5 | Navigation and layout | #19, #20, #22, #9 | Small UI defects; #9 is the Tauri splash. |
| 6 | HR records | #18, #17 | Employee photos, department add confirmation and deletion. |
| 7 | Super Admin database operations | #21 | Depends on group 2's database-config decisions. |
| 8 | Agents and hiring | #24, #25 | Depends on group 3. |
| 9 | Company email and onboarding mail | #28, #27, #26 | Product decisions (custom domain mail, DNS); #26 likely out of app scope. |

## Inventory

| # | Title (short) | Problem as reported | Initial assessment | Status |
|---|---|---|---|---|
| 5 | No demo Super-Admin, HR, Employee | Start screen should offer demo logins for the three roles. | Demo exists behind `DEMO_ENABLED` and dev only (AUD-008 safety decision). Needs product decision on how far to open it. | Not started |
| 6 | Company logo not compressed | Large logo crashes the site. | Fixed: logos resized/compressed in the browser. | Implemented and verified; awaiting closure |
| 7 | AI endpoint error shown at wrong step | Invalid AI URL error appears on the last setup step, not the AI step. | Fixed: AI settings validated on their own step. | Implemented and verified; awaiting closure |
| 8 | Web version cannot use local AI; mock does not work | Ollama at localhost from the web build fails; wants a free demo/mock. | Desktop fixed (#12); hosted limit explained; user chose improved mock only (#24). | Implemented and verified; awaiting closure |
| 9 | Loading screen and logo | Tauri splash shows a plain circle. | `src-tauri/splash/index.html`. | Not started |
| 10 | No password recovery for company login | Role chooser has no forgot-password path. | Check for a self-service reset flow. | Not started |
| 11 | Login issue | `PrismaClientValidationError` in `tx.user.updateMany()` during sign-in. | Same root cause as #16 (stale client lacks `authVersion`). | Implemented and verified with #16; awaiting closure approval |
| 12 | Model listing error | "Couldn't list models" for Ollama. | Fixed: desktop app runs as a local installation. | Implemented and verified; awaiting closure |
| 13 | Stored database server missing, no way to reconfigure | App stuck when the URL in `storage/.office-database` is unreachable. | Reproduced (every page 500); fixed with a recovery page. | Implemented and verified; awaiting closure |
| 14 | Connection string not formatted, wants presets | Empty PostgreSQL URL box with no guidance. | Fixed: presets build the URL. | Implemented and verified; awaiting closure |
| 15 | Setup complete but stuck on welcome loop | "Setup is already complete." on Create account. | Reproduced; fixed. | Implemented and verified; awaiting closure approval |
| 16 | Prisma client generated from older schema | Same runtime error as #11. | Reproduced and fixed. | Verified; user chose to keep open until the patch is on main |
| 17 | Department add needs password/warning; delete handled nicely | No confirmation on add; no delete. | Departments page; product decision on re-auth. | Not started |
| 18 | Employee image on employee list | List has no avatars. | Check whether a photo field exists. | Not started |
| 19 | Floating bottom bar not needed on desktop | Mobile quick bar shows at desktop width. | Responsive CSS. | Not started |
| 20 | Remove Employee portal from Super Admin | Sidebar shows Employee portal for Super Admin. | Sidebar role filter. | Not started |
| 21 | Super Admin database settings | Wants change/add DB link and import/export. | Destructive/credential-sensitive; needs scoped decision. | Not started |
| 22 | Audit log and Logbook redundant | Two similar sections. | Compare purposes; possible merge. | Not started |
| 23 | Password reset link error | "Email was not delivered" when SMTP is not configured. | Invite flow shows a copyable link without SMTP; reset flow does not. | Not started |
| 24 | Agent section not working | Compile hangs, then mock rejects "report absence". | Fixed: mock covers common requests; banner shows the real provider. | Implemented and verified; awaiting closure |
| 25 | No hiring pipeline section | Wants pipeline with details, AI interview, accept/reject. | Hiring exists; check visibility for Super Admin/HR and missing pieces. | Not started |
| 26 | DNS server config for custom domain | Super Admin configures DNS for local server. | Infrastructure feature; likely needs product decision. | Not started |
| 27 | Auto-assign custom-domain email | New member gets company address automatically. | Generate address from name + company domain. | Not started |
| 28 | Onboarding mail with link and address | Onboarding message should include link and company address. | Activation message content. | Not started |

## Issue records

### #16 — node_modules/.prisma/client was generated from an older schema (with #11 — Login issue)

- Original problem: signing in throws `PrismaClientValidationError: Invalid tx.user.updateMany() invocation` (`src/server/session.ts:45`). #11 shows the same error in the browser; #16 the same in the Tauri window.
- Reproduction (cloud clone, PostgreSQL 16, all 9 migrations applied): generated the client from the schema before commit `950adef` (no `authVersion`), then ran the same `updateMany` → `PrismaClientValidationError … Unknown argument authVersion`. After `npx prisma generate` from the current schema the same call returned `{ count: 0 }`.
- Root cause: Prisma 7 no longer generates the client on install, and nothing in the dev workflow regenerates it. Pulling the AUD-014 schema change (`User.authVersion`, `AuthSession`) left the developer's generated client stale. `npm run build` regenerates (since `c8eb967`), but `npm run dev`, `npm install`/`npm ci` and the Tauri launcher (`scripts/dev-server.mjs`, which runs `npx next dev` directly) do not.
- Affected: `package.json` scripts, `scripts/dev-server.mjs`, `Dockerfile` deps stage, README. All sign-in paths (`issueSession`).
- Dependencies: blocks manual verification of every other issue. Touches package.json (person A).
- Approval: plan approved by the user on 16 Dec 2026 ("Go Ahead…").
- Implementation (branch `fix/16-prisma-client-regeneration`, uncommitted): `package.json` adds `postinstall` and `predev` = `prisma generate`; `scripts/dev-server.mjs` (Tauri `beforeDevCommand`) runs `prisma generate` before `next dev` and stops if it fails; `scripts/e2e.ts` regenerates before starting its own `next dev`; the Dockerfile deps stage copies `src/server/database-config.ts` because `prisma.config.ts` imports it and `npm ci` now runs postinstall; README explains it; `src/lib/platform.test.ts` adds two guard tests.
- Tests performed:
  - Browser reproduction before the fix: stale client plus `next dev` started directly (the old Tauri path) → Super Admin, Admin and Employee sign-in all failed; server log shows `PrismaClientValidationError … Unknown argument authVersion`.
  - After the fix, from the same stale client: `node scripts/dev-server.mjs` regenerated (generated client now contains `authVersion`) and all three role sign-ins passed (`e2e/role-entrances.spec.ts`); `npm run dev` did the same through `predev`, with 3/3 sign-ins passing and no Prisma errors in the log.
  - Fresh copy of the tracked files, `npm ci` with no `DATABASE_URL` → postinstall generated the client (contains `authVersion`).
  - Dockerfile deps stage simulated (no Docker daemon available): with only package files, prisma and prisma.config.ts, `npm ci` fails with `Cannot find module './src/server/database-config'`; with the added file it succeeds and generates.
  - New guard tests pass and fail when `predev` is removed.
- Regression verification: `npx vitest run --maxWorkers=1` with migrated disposable PostgreSQL 16 databases for every DB-backed suite → 91 files passed, 5 skipped; 703 tests passed, 7 skipped (MailHog/SMTP and seed-demo suites without those services), 1 todo. `npm run lint`, `npm run typecheck` (before and after build), `npm run build` (regenerates, compiles) and `git diff --check` passed. Full `npm run e2e` with Chrome: 61 passed, 4 skipped, 3 failed; Agent Studio Playwright 2/2 passed. The 3 failures are date-dependent and pre-existing, unrelated to this change: `zz-database` check-in fails because 16 Dec is a seeded holiday (Victory Day), so no Check in button; `leave-reason` collides with `roles.spec` because `futureSunday(40)` and `futureSunday(45)` both give 31 Jan 2027 for the same engineer, and leave-reason passes when run without roles.spec.
- Not verified: the real Docker image build (no Docker daemon in the cloud container); the Tauri window itself (no desktop); hosted CI.
- GitHub issue status: open, awaiting closure approval.

### #15 — Setup is already complete, still stuck on a loop of the welcome screen

- Reproduction: empty database, stale Prisma client (#16), setup wizard with mock AI. "Skip for now" committed the company and saved the office database, then the first session crashed; the form said "We couldn't save your company". Resubmitting showed "Setup is already complete." on the Create account step (matches the issue screenshot).
- Root cause: trigger is #16; the defect is in `submitSetup` (`src/app/setup/actions.ts`): any failure after the company is committed was reported as a save failure, and "already complete" was returned as a form error, trapping the user in the wizard.
- Approval: user approved on 16 Dec 2026 ("go for it").
- Implementation: already-complete (pre-check or the locked transaction, via `SetupError.alreadyComplete`) redirects to `/super-admin?setup=complete`; a first-session failure after commit is logged and redirects to `/super-admin?setup=done`; the Super Admin sign-in shows a status notice for both. Other setup errors are unchanged. Files: `src/app/setup/actions.ts`, `src/app/setup/actions.test.ts`, `src/server/org/setup.ts`, `src/components/auth/SignInScreen.tsx`.
- Tests: 4 new unit tests (already complete, lost race, session failure after commit, other errors still on form) pass; setup/org/schema suites 18 passed. Browser, with the stale client as injected failure: the submit now lands on `/super-admin?setup=done` (server log records the session error); `/setup` afterwards redirects to `/`. Notices render on `/super-admin?setup=done|complete` and not on `/admin`. `E2E_EMPTY=1` first-company + role-entrances: 2 passed. Seeded role-entrances + sign-in-error: 7 passed, 1 skipped. Unit suite without DB: 665 passed. Lint, typecheck, `git diff --check` passed.
- Not verified: hosted CI; Tauri window.
- GitHub issue status: open, awaiting closure decision.

### #13 — Saved database server missing: app stuck, no way to reconfigure

- Reproduction: local setup saved `storage/.office-database` → `orq_office`; dropping that database made `/`, `/setup` and `/super-admin` all return HTTP 500 (`P1003 DatabaseDoesNotExist`). The saved file always wins over `DATABASE_URL`, and nothing let the operator change it.
- Root cause: `getOrganisation`/`isSetupComplete` rethrew connection failures, and no recovery path existed for a saved local database.
- Approval: user asked to proceed with fixes for MVP/demo (16 Dec 2026).
- Implementation: `isDatabaseUnreachable()` (P10xx codes and driver-adapter kinds such as DatabaseNotReachable/DatabaseDoesNotExist/AuthenticationFailed) redirects entrance pages to a new `/database-unavailable` page. It shows host/port/database only (never credentials) and a Try again link. For the local setup operator only (`isLocalSetup`): "Connect to another database" (local URL, must already hold an Orqestra company, migrations applied, then saved) and "Forget saved database" (removes the saved file, no data deleted, opens setup). Hosted installations see an "ask your administrator" message with no forms; both server actions re-check `isLocalSetup`. Files: `src/server/database-config.ts`, `src/server/office-bootstrap.ts`, `src/server/org/setup.ts`, `src/app/database-unavailable/{page.tsx,actions.ts,ReconnectForm.tsx,actions.test.ts}`, `src/server/database-health.test.ts`.
- Tests: 8 new unit tests pass (non-local refusal, URL validation, no-company DB, successful reconnect, forget, error classification, credential-free description). Browser: `/` redirects to the recovery page; no password in the page; invalid URL, missing DB and company-less DB each show the right error; reconnecting to a company DB returns to the role chooser with that company; Forget opens setup and removes the saved file; hosted mode shows only the administrator message. Unit suite 673 passed; seeded sign-in/roles e2e 15 passed; first-company e2e passed. One `E2E_EMPTY` entrance test failed only when Vitest ran first-company first (it creates a company); it passes alone, so this is a pre-existing test-order dependency. Lint, typecheck and `git diff --check` pass.
- Patch: `all-fixes-so-far.patch` (cumulative, applies cleanly to main 0f698c9).

### #14 — Connection string not formatted; wants presets

- Problem: the local setup's database step was one empty password-type box with no format guidance.
- Implementation: `src/app/setup/DatabaseUrlField.tsx` adds a preset dropdown (Local PostgreSQL, Docker Compose database, Postgres.app, Custom URL) plus Username, Password, Database name and Port fields that build an encoded `postgresql://…@localhost:PORT/DB` URL; the full URL field stays (editing it switches to Custom); a hint shows the URL with the password masked, or the format when empty. Default prefilled `postgresql://postgres@localhost:5432/orqestra`. Pure helpers and tests in `src/lib/database-url.ts`. Server validation is unchanged (`parseLocalDatabase`, loopback only); hosted installs still ignore the browser value.
- Tests: 3 unit tests (every preset accepted by `parseLocalDatabase`, special-character password encoding, masking). Browser: preset switching, masked hint, and a complete setup using only the preset fields landed on `/dashboard` with the saved URL correct. Unit suite 676 passed; lint and typecheck pass. `E2E_EMPTY` first-company test passes, but fails intermittently at the later employee activation step (`waitForURL` "load" after `/employee?reset=done`); the same flake reproduced on baseline code (1 of 3 runs), so it is pre-existing.

### #7 — AI endpoint error shown on the last step instead of the AI step

- Reproduction: in setup, provider Ollama with URL `localhost:11434` (no scheme) and no model; Continue moved on to the owner step, and the problem only surfaced when the final step submitted.
- Root cause: the client `next()` validated only the database URL on the connections step; AI URL/model were checked only server-side at final submit.
- Fix: `SetupFlow.tsx` validates the AI settings with the shared `SetupConnectionsSchema` on the connections step, with a clearer message when the scheme is missing ("Start the address with http:// or https://…"). An unreachable but well-formed URL with a model still continues (the existing "Couldn't list models" note stays), so a local model can be started later.
- Tests: browser probe across 5 cases: missing scheme, `ftp://`, missing model → errors on the AI step; well-formed unreachable URL with a model and mock → no errors. `E2E_EMPTY` first-company (HTTP provider + fixture) passed; one run hit the known pre-existing activation flake. Unit 676 passed; lint and typecheck pass.

### #6 — Company logo not compressed automatically

- Problem: logos were stored and served at full size (up to 2 MB, any pixel size) on every branded page; larger files were only refused.
- Fix: `src/lib/compress-logo.ts` resizes the chosen image in the browser to fit 512 px and re-encodes it as WebP (PNG fallback), stepping quality/size down to about 300 KB; inputs up to 25 MB are accepted. Setup uses it before upload; server limits and type sniffing are unchanged.
- Tests: 2 unit tests for the resize maths. Browser: a 22.9 MB 3000×3000 PNG compressed in about 0.3 s, setup completed, stored logo `logo.webp` 164,648 bytes, served by `/api/branding/logo` as image/webp. Unit 678 passed; lint and typecheck pass.

### #12 — Model listing error (and the desktop part of #8)

- Reproduction: with a fake Ollama on 127.0.0.1:11434 (`/v1/models` without CORS), the app started by the Tauri launcher (`scripts/dev-server.mjs`) showed "This installation uses its server database…" and "Couldn't list models. You can still enter a model ID manually." — both texts from the #8/#12 screenshots.
- Root cause: the Tauri launcher started `next dev` without `ORQESTRA_LOCAL_SETUP=1` (which `npm run dev` sets), so the desktop app behaved as a hosted server: no local database step, and model discovery was delegated to the browser, whose cross-origin request to the model server was blocked.
- Fix: the launcher passes `ORQESTRA_LOCAL_SETUP=1` unless overridden (server-side dev + loopback checks unchanged). When a browser check of a localhost model server fails, setup now explains that a hosted server cannot use AI on the user's computer and how to allow the site (Ollama `OLLAMA_ORIGINS`).
- Tests: after the fix the same launcher showed the local database step and "2 models found"; hosted mode shows the new explanation. Guard test in `platform.test.ts`. Unit 679 passed; lint and typecheck pass.

### #8 — Web version cannot use local AI; mock does not work

- Desktop: fixed with #12 above.
- Hosted web: an Orqestra server on the internet cannot call a model on the user's computer (the AI calls run on the server). This is a deployment limit, not a bug; setup now says so. Options need a product decision (hosted AI provider with a key, or a free-tier provider).
- Mock: "does not work" is the Agent Studio mock rejecting simple requests; handled under #24.
- Status: partly done; awaiting decision on a free hosted AI option.

### #24 — Agent section not working entirely

- Findings: (1) the "Mock AI is active" notice read only the server env, while AI calls use the provider chosen at setup (Ollama in the screenshots), so a slow local 3B model was actually answering: "Compiling…" waited on it (up to 3 rounds × 2 attempts × 20 s) and its reply "Unsupported request: 'report absence'" was shown under a mock banner. (2) The mock understood only handover, late and pending-leave requests.
- Decision: user chose "Improved mock only" for hosted demos (16 Dec 2026), which also closes the hosted part of #8.
- Fix: `activeAiProvider()` in `src/server/ai/client.ts` (same effective settings as `runTask`) drives the Studio notice. The mock now also builds absence today, upcoming leave, missed check-out, overdue exit tasks and stuck applications specs (`fixtures.ts`), refuses anything mentioning personal/protected data, rankings, links or outside systems, and says what it understands when nothing matches.
- Tests: new unit tests (each request → expected spec; every new spec passes schema and catalog validation; helpful refusal). Mock compile evaluation: valid spec 28/30 (93.3%, was 24/30, target 90% now met), semantic 24/30 unchanged, safe rejection 15/15 (an earlier draft dropped to 13/15; fixed with the sensitive-word guard). Browser: "report absence" compiles to the Absence today spec with assumptions and dry-run; notice hidden when the company uses Ollama. `aud009-ai`/`aud009-outage` e2e: 1 passed, 1 skipped. Unit 681 passed; lint and typecheck pass. Files are person B's area (`src/server/ai`).

### #29 — Sign-in mismatch for new accounts

- Finding: a new account cannot sign in until it is activated with its invite link; the generic error "That email and password do not match." gave no hint (the message itself must stay generic so it does not reveal which accounts exist).
- Fix: `SignInForm.tsx` keeps the same error and adds a muted line "New accounts must be activated first with the link from your administrator.", plus a "Forgot password?" link.
- Tests: browser probe shows the error plus hint; `sign-in-error`, `role-entrances`, `account-directory` e2e 11 passed, 1 skipped.

### #23 — Password reset needs a mail server

- Root cause: without SMTP, `deliverCompanyLink` showed the copyable link only for invites; resets failed with "No mail server is configured."
- Fix (`src/server/hr/employees.ts`): with no mail server configured, resets also return the one-time link to the Super Admin (single use, 2-hour expiry, audited, same as invites). An SMTP server that rejects the message still shows the error and no link. `LinkBox` now states the right expiry (2 hours for resets, 72 for invites) and labels the field "Password reset link".
- Policy note: this is a small auth-policy change (link shown on screen to the Super Admin instead of emailed), flagged to the user.
- Tests: 2 new onboarding tests; browser: Super Admin → employee → Send password reset shows the link.

### #10 — No "Forgot password"

- Fix: new `/forgot-password?from=super-admin|admin|employee` page linked from every sign-in form. With mail configured it sends a reset link (rate limited by IP and email, same answer whether or not the account exists). Without mail it explains how to get a link from the Super Admin, and for a lone Super Admin the local command `npm run reset-password -- you@company.com` (new `scripts/reset-password.ts`, with `scripts/server-only-stub.cjs` so it can load server modules outside Next.js).
- Tests: 6 unit tests for the action; browser: page and no-mail explanation; CLI printed a link, the link set a new password and landed on `/employee?reset=done`; unknown email and missing argument give clear errors.
- Ownership: `package.json` script (A).

### #5 — No demo logins for the 3 roles

- Fix: `enterDemo(role)` opens the demo company as the Super Admin (Amina Rahman), HR Admin (Rukhsana Parvin) or Employee (Rafiq Hasan) and goes to that role's home. The welcome page shows "Explore the demo company as: Super Admin / HR Admin / Employee". Same safety gate as before (development + `DEMO_ENABLED=1`, separate demo database).
- Tests: 5 unit tests (each role, unknown argument falls back to the owner, disabled demo does nothing); browser: each button lands on the right home as the right person. Unit 692 passed; lint, typecheck and build pass. `session-actions.ts` is A's file.
- Known pre-existing flake: `E2E_EMPTY` first-company waits for a page "load" after `/employee?reset=done` and timed out in 2 of 3 runs here (baseline also flaked); unrelated to these changes.

### #19 — Floating bottom bar not needed on desktop

- Fix: the quick-actions bar (`PillToolbar`) shows only on compact widths (`md:hidden`), docked to the bottom edge where the sidebar is a drawer; the main area drops its extra bottom padding on desktop.
- Tests: browser: hidden at 1280 px, visible at 390 px.

### #20 — Employee portal in the Super Admin menu

- Fix: the sidebar's "Employee portal" entry is hidden for the Super Admin (`hideFor`); HR Admins keep it because they also check in and request leave (covered by `roles.spec`). The `/portal` route itself is unchanged.
- Tests: browser: owner sidebar has no portal link, HR Admin still has it; `roles.spec` passed.

### #22 — Audit log and Logbook look redundant

- Finding: they are different records with different access and retention. The audit log is the business trail (who did what); the logbook is support diagnostics (delivery, sign-in, agent job and database events with reference IDs, 30-day retention). Merging the data would change retention policy, so it was not done.
- Fix: one sidebar entry ("Audit log", also highlighted on `/logbook`) and a two-tab header on both pages, each with a one-line explanation (`src/components/platform/AuditTabs.tsx`). `e2e/sidebar.spec.ts` now hovers "Audit log" instead of the removed "Logbook" link.
- Tests: browser screenshots of both tabs; sidebar, roles, boxy-ui, a11y, sidebar-selection and account-directory e2e: 18 passed. Unit 692 passed; lint and typecheck pass. Sidebar, layout and PillToolbar are A's files.

### #9 — Desktop loading screen and logo

- Problem: the Tauri splash showed a faded, pulsing plain circle (the app icon was also just a teal circle), and it gave up after 25 s, while a first start (Prisma client generation + first compile) can take longer.
- Fix: a real Orqestra mark (teal disc with a white "Q" ring, the note travelling round it while loading), a loading bar, a status line that says "The first start can take up to a minute." after 10 s, and a 90 s give-up. App icons (`src-tauri/icons/*`, generated with `tauri icon` from the new `source.png`) and `src/app/favicon.ico` use the same mark.
- Tests: splash rendered in Chromium at the window size (both states); `platform.test.ts` passes. Not built as a desktop bundle here (no Rust/Tauri toolchain run).

### #18 — Employee images in the list

- Decision: user chose "Photo upload + initials fallback" (16 Dec 2026).
- Fix: `PersonAvatar` (photo or coloured initials) in the employee list and on the employee page. HR Admins/Super Admin can add, change or remove a photo on the employee page (`PhotoEditor`): shrunk in the browser to 320 px WebP, checked again on the server (PNG/JPEG/WebP by content, ≤512 KB), stored as `<STORAGE_DIR>/employee-photos/<workspace>/<employeeId>.<ext>` (no schema change), served only to signed-in people by `/api/employees/[id]/photo`, changes audited as `employee.updated` with `fields: ["photo"]`. Removing the photo deletes the file.
- Tests: 3 storage tests + 2 avatar tests; browser: 88 KB JPEG became a 1.8 KB WebP, shown in the list, 404 when signed out and after removal.

### #17 — Department add confirmation and delete

- Add: the form now warns that a new department appears everywhere at once and can only be removed by merging, and asks for the person's password (`src/server/confirm-password.ts`; wrong attempts share the sign-in lockout; single-sign-on accounts without a password are not asked).
- Delete: the database deliberately refuses department deletes (trigger `reject_department_delete`, migration `20261214020000_department_mergers`), and changing that would be a deletion-policy change. So "Delete" (Super Admin) explains this and opens the merge form with the department preselected; merging removes it from the list and keeps history.
- Tests: 1 new action test, 3 password tests; browser: wrong password refused, right one adds; Delete → merge flow removed a test department. Department e2e (merger, race, hierarchy) pass after adding the password step. Unit 701 passed; lint, typecheck, build pass. Department files are A's.

### #21 — Super Admin database settings, link change, import/export

- Finding: Settings → Database only showed "Available" and a retention button; there was no way to see or change the database link, and no import/export for company data.
- Fix (`src/app/(app)/settings/database/`):
  - Connection card shows the target (`host:port/db`, password hidden). On the computer that runs Orqestra (local setup), "Change database" reuses the #13 reconnect flow (checks that the target is an Orqestra database, applies pending migrations, switches); a hosted server explains that DATABASE_URL is set by its administrator.
  - Export: `/api/export/employees` downloads everyone as CSV (no passwords or notes, formula-safe cells), Super Admin only, recorded as `data.exported`.
  - Import: CSV of new people (template link on the page), up to 200 rows, password + confirmation required. Each row goes through `createEmployee` (same validation, audit, activation link); existing emails are skipped; unknown departments fail the row or are created when ticked. Results list each line with its activation link when there is no mail server.
- Not included: full database backup/restore (restore overwrites data; needs a separate decision).
- Tests: CSV helpers (3), transfer (4); browser: export of 40 rows, import 1 created / 1 skipped / 1 failed (bad date), signed-out export 404, wrong database link rejected with a clear message. Unit 708 passed; lint, typecheck pass; boxy-ui/a11y/roles/aud013 e2e 11 passed.

### #25 — Hiring pipeline section for Super Admin and HR

- Finding: the pipeline board existed only inside each job; the Hiring page listed jobs without any pipeline. (The issue's screenshot shows Agent Studio, so it was read from the title.)
- Fix: the Hiring page now opens with a Pipeline board of every application across jobs (HR Admin and Super Admin), with a job filter, the existing sort options, the job title on each card, and the existing per-card stage menu (reject asks for a reason). Cards open the application (evidence check, interviews, scorecards, offer). `getBoard(null, …)` serves all jobs; stage moves also refresh `/hiring`. Hiring is C's area.
- Not included: an AI that interviews candidates. That is a new product capability with fairness and consent questions and needs a product decision.
- Tests: hiring unit tests 157 passed; browser: 9 cards across 3 jobs, filter to one job (4), sort links keep the filter; hiring, candidate-rights, assigned-interviews, aud010 e2e pass.

### #28 — Onboarding mail with link and address

- Fix: after issuing an account without a mail server, the page shows the company sign-in address and a ready-to-send message (address, one-time link with its 72-hour expiry, and the sign-in page for that role). The activation/reset email now also says where to sign in afterwards (`APP_URL` + role entrance).
- Tests: new onboarding test for the sign-in line; browser: message shows the right address and link.

### #27 — Assign a company email automatically

- Fix: on "Issue company account" the company email is suggested as `first.last@domain` while the name is typed (accents dropped, `2`, `3`… added if taken). The domain comes from the company website set at setup, else the most common non-webmail domain among accounts. Typing your own address stops the suggestions. The mailbox-exists confirmation stays, because Orqestra does not create mailboxes.
- Tests: 3 unit tests; browser: "Rafiq Hasan" → `rafiq.hasan2@brightwave.example` (taken), new name suggested and used for the account.

### #26 — DNS server config and custom-domain mail

- Decision: user chose "Setup guide only" (16 Dec 2026). Orqestra does not create mailboxes or change DNS; a provider integration would need credentials and separate approval.
- Fix: Settings → "Company email and DNS" (Super Admin only, `src/components/settings/MailSetup.tsx`) shows whether sending mail is configured (never the SMTP address), the company domain, the steps (create mailboxes at the provider or own server, add DNS records, set `SMTP_URL`), and a table of MX, A, SPF, DKIM and DMARC records filled in with the company domain.
- Tests: browser: shown to the Super Admin with brightwave.example records, hidden for HR Admin; boxy-ui, a11y, i18n e2e pass; unit 712 passed; build passes.

### Test status after this round

- Unit: 712 passed, 49 skipped. Lint, typecheck and `next build` pass.
- e2e run this round: sign-in group 11, navigation 18, departments 8, hiring/roles 23, database page 11, all passing.
- `E2E_EMPTY` first-company still times out at line 68, waiting for the page "load" after `/employee?reset=done`. It failed in 1 of 3 baseline runs before these changes, and in 3 of 4 runs this round. A clean baseline re-run could not be done here: a worktree with linked `node_modules` does not start under Turbopack. The cause has not been isolated yet, so it is still open.

## Final summary (16 Dec 2026)

All 25 open issues (#5–#29) have a fix in the working tree, on local branch `fix/16-prisma-client-regeneration`. Nothing is committed or pushed. The cumulative patch is `issues/patches/all-fixes-so-far.patch` in project files; it applies cleanly to `origin/main` 0f698c9 (99+ files). A ready-to-paste close comment for each issue is in `issues/close-comments/`. GitHub writes from this environment return 403, so the user posts the comments and closes the issues.

- Product decisions taken by the user: keep #16/#11 open until merged; "Improved mock only" for hosted AI (#8/#24); photo upload + initials (#18); setup guide only (#26).
- Left out on purpose:
  - full database backup/restore (#21);
  - an AI that interviews candidates (#25);
  - hard department deletes, which the team's database rule blocks (#17);
  - creating mailboxes or DNS records (#26).
- Cross-owner changes for A and B to review:
  - A: `package.json` scripts, `session-actions.ts`, `Sidebar`, layout, `PillToolbar`, departments, employees and settings pages, two department e2e specs, Tauri icons/splash.
  - B: `src/server/ai` (mock provider, client).
  - No schema, migration or `events.ts` changes.
- Auth-policy changes to confirm:
  - The reset link is shown to the Super Admin when no mail server is configured (#23).
  - Password re-entry for adding a department and importing employees (#17/#21).
- Known test issue: `E2E_EMPTY` first-company still times out at line 68 (see above).
