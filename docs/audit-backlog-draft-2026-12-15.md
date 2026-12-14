# Showcase audit backlog — finalized

This is the finalized audit backlog, not approval to implement. See `audit-discovery-2026-12-15.md`, `audit-requirement-matrix-2026-12-15.md`, and `audit-final-2026-12-15.md` for evidence and limitations. Ticket IDs are intentionally stable and independently testable.

## M0 — environment and execution

### AUD-001 — Restore reproducible environment setup

- Requirement IDs: FR-M1-08, FR-M11-02, FR-M12-01, FR-M12-03.
- Category / priority: Configuration / P0.
- Current state: README and test tooling refer to `.env.example`, but it is absent and `.gitignore` ignores it. The CI documentation check prints a missing-file error while exiting successfully.
- Expected state: A clean checkout has a safe environment template and the documented setup and CI validation fail clearly on missing inputs.
- Problem / root cause: The required template is missing; the shell loop masks the failed command substitution.
- Affected modules: `.gitignore`, README, environment configuration, CI and deployment documentation.
- Plan: Inventory actual variables and requirements, add a secret-free template, explicitly include it in version control, harden the CI check and align setup instructions.
- Acceptance: Clean-checkout setup can follow the instructions; no secrets are included; the CI check fails for a missing template or undocumented variable.
- Testing: Fresh isolated checkout or equivalent, CI check positive and negative cases, environment validation and documented startup.
- Dependencies / complexity: None / Small.

### AUD-002 — Repair browser and database test orchestration

- Requirement IDs: FR-M12-01, FR-M20-04.
- Category / priority: Testing / P1.
- Current state: `npm run e2e` reported 43 passes, five failures, two skips and a suite discovery failure. Agent Studio passes its two tests when invoked with Playwright Test separately. A database integration test expects an obsolete agent role, and an exit test assumes seeded data.
- Expected state: One documented workflow runs both runners with isolated fixtures and reflects the current three-role policy and current navigation.
- Problem / root cause: Vitest includes a Playwright Test file; several assertions retain earlier roles and redirect behavior; the sign-in timeout has an unconfirmed cause.
- Affected modules: E2E runner/configuration, hierarchy and hiring tests, database integration fixtures and CI.
- Plan: Separate runner discovery, update assertions only after confirming intended behavior, isolate test prerequisites, diagnose the timeout, and make skipped coverage visible.
- Acceptance: Documented CI commands exercise both browser suites and database tests with no unexplained failures; intentional skips are justified.
- Testing: Clean isolated database run, both browser runners, role-denial and fixture-isolation checks.
- Dependencies / complexity: AUD-001 for clean setup / Medium.

## M1 — core functionality

### AUD-003 — Enable assigned staff to participate in interviews safely

- Requirement IDs: FR-M14-02, FR-M14-03.
- Category / priority: Feature / P1.
- Current state: Interview selection and live scorecard entry accept only Admin and Super Admin. The scorecard helper models assigned Employee interviewers, but the guarded entry point denies them.
- Expected state: An explicitly assigned interviewer can access only the interview and feedback needed for that assignment; unrelated staff remain denied.
- Problem / root cause: The three-role migration narrowed scheduling, application reads and scorecard guards without replacing the earlier interviewer-specific access path.
- Affected modules: Hiring access, interview scheduling, scorecards, navigation and calendar route.
- Plan: Define a resource-scoped interviewer capability consistent with the three-role architecture; allow selection of eligible active staff; expose a minimal assigned-interview view and authorized feedback path.
- Acceptance: Assigned Employee can find their interview, obtain its calendar entry and submit one scorecard; an unassigned Employee cannot read candidate data or submit; HR permissions remain intact.
- Testing: Two Employee sessions and HR session; direct routes and actions, assignment changes, privacy, duplicate feedback and regression tests against PostgreSQL.
- Dependencies / complexity: AUD-002 for reliable browser regression / Medium.

### AUD-004 — Preserve interview and offer audit events

- Requirement IDs: FR-M1-11, FR-M4-03, FR-M4-04, FR-M14-01, FR-M14-03, FR-M14-02, FR-M15-01–04.
- Category / priority: Bug / P1.
- Current state: A browser-scheduled interview was saved without an `interview.scheduled` Event. `emitHiring` silently ignores names absent from `EVENT_VERBS`; interview, scorecard and offer verbs are absent.
- Expected state: Each intended hiring mutation produces its traceable audit event and eligible webhook consumers can receive it, consistent with the global mutation requirement.
- Problem / root cause: The hiring event whitelist was not integrated with the central event contract.
- Affected modules: Hiring pipeline, interviews, scorecards, offers, events and webhook subscriptions.
- Plan: Inventory actual hiring verbs and metadata, register the necessary events, ensure failures cannot falsely claim an audited mutation, and review transaction boundaries without exposing sensitive values.
- Acceptance: Scheduling, scorecard and each offer transition produce correctly attributed events once; permitted webhook subscriptions see them; no sensitive notes or amounts leak into event metadata.
- Testing: Real database action tests, event assertions, webhook and failure-path regression.
- Dependencies / complexity: None / Medium.

### AUD-005 — Reconcile interview journey with product-plan promises

- Requirement IDs: FR-M14-01–04, FR-M16-05, FR-M17-04; Build-From-Scratch Plan p.29 and HR product plan proposals.
- Category / priority: Feature / P2, subject to scope decision.
- Current state: The narrower Build-From-Scratch Plan and PRD specify stage changes, scheduling, scorecards, calendar files and load. The separate HR product plan proposes automatic stage change and feedback request after booking, plus broader execution and decision follow-up. Scheduling currently leaves SCREEN unchanged and candidate stage email says the appointment time will be sent separately.
- Expected state: A documented, approved interview workflow with truthful stage, appointment and feedback handoffs.
- Problem / root cause: Requirements sources differ; the implementation uses independent manual actions. No execution status, rescheduling or meeting details were found in the inspected model and form.
- Affected modules: Pipeline, interview form, notifications, scorecards, candidate portal and offer/rejection.
- Plan: Agree which broader product-plan behaviors are in showcase scope, then implement only approved gaps with clear human decision points and failure handling.
- Acceptance: The agreed journey works from SCREEN through scheduling, interview, feedback and decision, including candidate communication and changes; unsupported capabilities are accurately documented.
- Testing: Complete browser/database journey, stale/repeated action and unauthorized scenarios, email failure and candidate privacy.
- Dependencies / complexity: Product scope decision; AUD-003 and AUD-004 / Large.

## M2 — integration and data consistency

### AUD-006 — Correct exit retention anchor

- Requirement IDs: FR-M5-07, FR-M16-03, FR-M17-03, FR-M17-04.
- Category / priority: Bug / P1, pending isolated boundary reproduction.
- Current state: Retention uses `lastWorkingDay` for closed cases; the schema does not record a closure timestamp. FR-M5-07 specifies 12 months after closure.
- Expected state: An exit case is retained for the configured period after it actually closes.
- Problem / root cause: The retention calculation uses departure date as a proxy for closure, potentially purging cases closed late too early.
- Affected modules: Exit case schema, closure, retention job and tests.
- Plan: Reproduce the boundary in an isolated database; introduce a safe closure-time representation and migration/backfill policy; update retention calculation and documentation.
- Acceptance: A case closed late remains until its retention deadline, repeated runs are safe, and legacy rows follow an explicitly documented conservative policy.
- Testing: Clock-controlled database tests around closure and retention boundaries; regression for open cases and existing audit events.
- Dependencies / complexity: Backfill policy decision for historical records / Medium.

## M4 — reliability and architecture

### AUD-007 — Assess dependency advisories and safe remediation

- Requirement IDs: NFR-06 and deployment/security constraints; no direct FR row.
- Category / priority: Architecture / P2.
- Current state: `npm audit --omit=dev` reports seven high-severity findings in dependency paths including Nodemailer and Prisma tooling. Exploitability in this application has not been established.
- Expected state: Relevant exposure is understood and a compatible remediation or explicit limitation is recorded.
- Problem / root cause: Locked dependency versions have reported advisories; blindly applying the suggested forced fix would change major versions.
- Affected modules: Dependency graph, mail and build tooling.
- Plan: Map affected versions and reachable code paths, choose compatible fixes if available, and document residual risk.
- Acceptance: Advisory assessment records applicability, selected resolution and verification without an unreviewed major downgrade.
- Testing: Dependency audit, mail and full regression/build checks after any approved changes.
- Dependencies / complexity: None / Medium.

### AUD-008 — Make demo workspace isolation safe for the chosen deployment

- Requirement IDs: FR-M1-01, FR-M1-10, FR-M12-03, FR-M13-01–03.
- Category / priority: Configuration / P1 for shared demos; P2 for a single-user local demo.
- Current state: The real/demo selector is process-global and persists to a storage file. Documentation says shared servers must disable demo mode.
- Expected state: The showcase deployment cannot unintentionally switch other users' active database or expose a demo shortcut in a shared environment.
- Problem / root cause: Workspace selection was designed for a single-user desktop process, not per-session shared operation.
- Affected modules: Workspace selection, sessions, demo entry, deployment configuration.
- Plan: Confirm the actual demo topology, enforce the documented single-user constraint or design scoped selection if shared demo use is required.
- Acceptance: The chosen deployment has a tested configuration preventing cross-user workspace switching; limitations are explicit.
- Testing: Concurrent sessions and real/demo isolation on disposable databases; verify shared-server configuration.
- Dependencies / complexity: Demo topology decision / Medium.

## M5 — evaluation, documentation and showcase

### AUD-009 — Establish credible AI evaluation and demo claims

- Requirement IDs: FR-M7-12–16, FR-M10-01–14, FR-M11-01–08, AI-01–AI-18.
- Category / priority: Testing / P1 if real AI is a showcase claim.
- Current state: Mock compiler valid-spec rate is 80% against 90%; historical local-model results miss targets; human evidence markers and real-model evidence/bias runs are outstanding.
- Expected state: Demonstrated model capabilities and limitations match dated measurements; demo fixtures and mock behavior are explicitly labelled.
- Problem / root cause: Evaluation and model-selection work is unfinished, and deterministic mock scores do not establish real-model performance.
- Affected modules: AI configuration, evaluation scripts/results, model card, showcase documentation.
- Plan: Choose an authorized model and data set, complete human labels and real-model evaluations, investigate misses, and rehearse an honestly labelled fallback.
- Acceptance: Results and thresholds are recorded accurately, failures are disclosed, and any model used in the demo is tested for its claimed tasks.
- Testing: Compiler, evidence and bias evaluations, provider outage path and rehearsal.
- Dependencies / complexity: Model access and human markers / Large.

### AUD-010 — Complete interview and full-product regression coverage

- Requirement IDs: all matrix rows currently marked Implemented but unverified, plus FR-M12-06, FR-M18-01–06, FR-M19-01–02, FR-M21-01–03.
- Category / priority: Testing / P1.
- Current state: The hiring browser suite covers intake and evidence, not scheduling through feedback and decision. Many individual requirements remain unverified end to end.
- Expected state: Core showcase journeys have repeatable tests and a documented manual pass, including UI, API, database, role boundaries and errors.
- Problem / root cause: Existing tests concentrate on isolated helpers and selected browser flows; the full cross-module journey lacks coverage.
- Affected modules: HR, hiring/interviews, agents, roles, integrations and test documentation.
- Plan: Complete the requirement-level matrix, add targeted integration/browser cases for verified gaps, run responsive/accessibility and documented startup checks, and rehearse twice.
- Acceptance: Every promised core requirement has evidence or an explicit limitation; critical journeys pass and remaining risks are documented.
- Testing: Isolated end-to-end, negative and persistence scenarios plus final build and regression.
- Dependencies / complexity: Relevant fixes and scope decisions / Large.

## Provisional dependency order

AUD-001 → AUD-002 → AUD-003/AUD-004/AUD-006/AUD-008 → approved scope work in AUD-005 and evaluation AUD-009 → AUD-007 → AUD-010. Independent issues should remain separate tickets. Reprioritize after the unfinished audit; do not begin implementation until the user approves the complete backlog.

## Additional finalized tickets

### AUD-011 — Verify candidate data-rights journey and portal export

- Category / priority: Integration / P1.
- Requirement IDs: FR-M16-03, FR-M17-01–04.
- Current behavior: Core export/anonymisation/retention code and tests exist, but the candidate portal export, withdrawal grace behavior, file deletion, and retention boundary were not all verified together.
- Expected behavior: A candidate can export only their own bundle, withdraw, observe the approved grace-period behavior, and reach the documented anonymisation result; staff export remains scoped.
- Evidence: `docs/results/a-data-rights.md`, `src/server/rights-core.test.ts`, `src/server/rights-integration.test.ts` (skipped without a test database), and the requirement matrix.
- Root cause: Cross-route and clock-boundary coverage is incomplete; grace-period OQ-08 remains open.
- Affected files/modules: `src/server/rights*.ts`, portal routes/actions, retention route, storage.
- Proposed resolution: Decide OQ-08, then run isolated PostgreSQL and portal tests with file fixtures and boundary clocks.
- Acceptance criteria: Export contains the five required parts; candidate A cannot access B; withdrawal and retention are idempotent and leave only the documented aggregate/history fields.
- Testing requirements: Database integration, portal browser, storage deletion, clock-boundary and authorization tests.
- Dependencies / complexity: OQ-08 and AUD-001 / Medium.

### AUD-012 — Verify public integrations and external services

- Category / priority: Configuration / P1.
- Requirement IDs: FR-M1-04, FR-M2-01, FR-M8-04–05, FR-M12-03–05, FR-M16-01/05, FR-M18-03–05, FR-M22-01.
- Current behavior: OIDC, SMTP, cron, Docker, webhooks and local storage have code paths or test doubles; real provider/service and clean-machine evidence are absent.
- Expected behavior: Documented external integrations start, authenticate, deliver, retry and fail safely in the selected showcase topology.
- Evidence: `docs/deploy.md` explicitly says the clean-machine test and Docker run are not done; `docs/results/a-oidc.md` says real providers were not tried; SMTP is optional and unverified.
- Root cause: Credentials/infrastructure were unavailable and no disposable integration harness was completed.
- Affected files/modules: deployment, OIDC, mail, webhook network, cron, storage, Docker.
- Proposed resolution: Use disposable local/test providers only; record exact topology, logs, and failure cases.
- Acceptance criteria: Docker stack health passes; test OIDC round trip works; MailHog receives expected messages; webhook signature/retry/replay checks pass; no production credentials are used.
- Testing requirements: Clean machine, Docker Compose, mock OIDC, MailHog, webhook receiver and cron cadence.
- Dependencies / complexity: AUD-001 / Large.

### AUD-013 — Complete visual, responsive and accessibility audit

- Category / priority: UI/UX / P2.
- Requirement IDs: FR-M20-01–04 and related page-level requirements across M1–M21.
- Current behavior: Setup screen renders after a short hydration state; historical axe evidence exists, but no complete desktop/mobile/manual keyboard/contrast pass was completed in this continuation. Licensed font availability also needs confirmation.
- Expected behavior: Showcase pages have verified loading/empty/error states, responsive layout, visible focus, labels, contrast and consistent typography.
- Evidence: Local browser observation of `/setup` showed an initial “Hello” loading state followed by the setup CTA; `docs/results/a-bangla.md` says pages were not rendered when written; current browser orchestration has known failures.
- Root cause: UI verification was deferred while domain work concentrated on server behavior.
- Affected files/modules: app pages/components, `globals.css`, fonts, axe/browser configuration.
- Proposed resolution: Run a page inventory at desktop and mobile viewports, record screenshots, fix only approved findings, and rerun axe/keyboard checks.
- Acceptance criteria: Findings are reproducible; critical pages pass keyboard and serious axe checks; mobile screenshots show no clipped/overlapping controls; loading states are intentional and documented.
- Testing requirements: Browser screenshots, viewport matrix, axe, keyboard-only navigation and native Bangla-font check.
- Dependencies / complexity: AUD-002 / Medium.

### AUD-014 — Reconcile current role/session architecture with PRD wording

- Category / priority: Architecture / P2.
- Requirement IDs: FR-M1-03, FR-M1-04, FR-M22-01.
- Current behavior: The app uses signed-cookie sessions and direct OIDC rather than Auth.js; this is documented as a deliberate deviation, but the exact compatibility/security acceptance has not been formally signed off.
- Expected behavior: The showcase scope explicitly approves the session/OIDC design and its security properties, or identifies a bounded migration decision.
- Evidence: `README.md`, `docs/access-architecture.md`, `docs/results/a-oidc.md`, and current session/OIDC source.
- Root cause: PRD wording and implemented architecture diverged during integration.
- Affected files/modules: session, auth, OIDC, PRD/deployment documentation.
- Proposed resolution: Review the deviation against the intended three-role policy; update requirements or create a narrowly scoped compatibility ticket.
- Acceptance criteria: Session duration/claims, deactivation, OIDC linking, nonce/PKCE/JWKS checks, and role boundaries are explicitly accepted and tested.
- Testing requirements: Security review plus isolated auth/OIDC tests.
- Dependencies / complexity: Product/architecture decision / Small.

### AUD-015 — Assess dependency advisories for showcase exposure

- Category / priority: Reliability / P2.
- Requirement IDs: NFR-01, NFR-06 and deployment security constraints.
- Current behavior: `npm audit --omit=dev` reported seven high-severity advisories; reachability and compatible remediation are not established.
- Expected behavior: Each advisory is classified as reachable/not reachable, with a safe version decision and residual-risk note.
- Evidence: Historical audit output recorded in `audit-discovery-2026-12-15.md`; no forced upgrade was applied.
- Root cause: Locked dependency graph contains advisories and major-version fixes are not automatically safe.
- Affected files/modules: package lock and affected mail/Prisma/build paths.
- Proposed resolution: Review advisory paths and apply only compatible, tested changes; otherwise document the limitation for the showcase.
- Acceptance criteria: No unexplained high-severity advisory remains in the showcase risk register.
- Testing requirements: npm audit, lint, typecheck, tests and build after any approved dependency change.
- Dependencies / complexity: None / Medium.

### AUD-016 — Repair stale generated artifacts in verification workflow

- Category / priority: Testing / P2.
- Requirement IDs: FR-M12-01 and the Next.js generated-type workflow.
- Current behavior: Before a fresh production build, `npm run typecheck` failed because stale `.next/types` referenced the removed `/sign-in` route; after `npm run build`, typecheck passed. The generated directory is untracked.
- Expected behavior: A documented clean verification sequence does not report stale generated route types as a source failure.
- Evidence: Reproduced on 15 Dec 2026; `npm run lint` passed, `npm run build` regenerated types, and `npm run typecheck` then passed. No tracked files changed.
- Root cause: Generated Next.js type output was stale relative to the current route tree.
- Affected files/modules: `.next` generated output and CI verification order.
- Proposed resolution: Ensure CI/build ordering or clean generated output before typecheck; do not commit `.next`.
- Acceptance criteria: Clean checkout passes the documented build/typecheck sequence with no stale-route diagnostics.
- Testing requirements: Fresh checkout, clean `.next`, typecheck before/after build, CI dry run.
- Dependencies / complexity: AUD-001/AUD-002 / Small.
