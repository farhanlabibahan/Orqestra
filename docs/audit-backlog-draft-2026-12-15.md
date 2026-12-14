# Showcase audit backlog — draft

This is an evolving backlog. It is not yet a complete inventory and is not approval to implement. See `audit-discovery-2026-12-15.md` for test evidence and limitations. Priorities are provisional pending the remaining journey and scope audit.

## M0 — environment and execution

### AUD-001 — Restore reproducible environment setup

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
