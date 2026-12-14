# Orqestra Phase Two audit — final handoff

Date: 15 December 2026. Audit-only continuation; no application, test, schema, authentication, authorization, or dependency implementation changes were made.

## Executive assessment

Orqestra is a substantial showcase candidate with working foundations, HR rules, hiring intake/evidence review, agent-domain logic, and a documented deployment shape. It is not yet ready for an unqualified live demonstration. The main demonstration risks are interview participation and auditability, incomplete cross-module journeys, unverified external integrations, incomplete UI/accessibility verification, and AI evaluation claims that are currently mock- or small-local-model-based.

The complete requirement matrix is in `docs/audit-requirement-matrix-2026-12-15.md`; the finalized ticket backlog is in `docs/audit-backlog-draft-2026-12-15.md` (title finalized in place). The matrix contains all 161 PRD functional IDs across 22 modules and found no missing or duplicate IDs.

## Current evidence

- Git checkout: clean, `main`, revision `2bd7cfb`; the two prior audit documents are committed. No unexpected implementation changes or untracked audit files remain.
- Current checks: lint passed; production build completed; typecheck passed after the build regenerated stale `.next` route types.
- Focused tests: 72 passed, 18 skipped across interview, scorecard, pipeline, agent, rights and OIDC-core selections. OIDC tests could not bind a loopback listener in this sandbox (`EPERM`), so that result is infrastructure-blocked, not a product pass/fail.
- Historical baseline retained from Phase One: 629 unit/integration passes, 15 skips, one todo; database suite 642 passed, two failed, one skipped; browser suite 43 passed, five failed, two skipped, one discovery failure; Agent Studio Playwright 2 passed.
- Browser observation: the local setup page reached the intended setup CTA after a short initial “Hello” hydration state. This is evidence of a working entry screen, not proof of all page layouts or responsive behavior.

## Functional journey report

### Platform and onboarding

Setup, signed-cookie sessions, role entry, deactivation, throttling, health, audit log and demo paths exist with unit/e2e evidence. The PRD says Auth.js/JWT, while the implementation deliberately uses direct signed-cookie sessions and direct OIDC; this is documented but needs an explicit scope decision (AUD-014). `.env.example` is missing, and the CI check masks that missing-file failure (AUD-001). Demo workspace selection is process-global and safe only under the documented single-user/per-tenant topology (AUD-008).

### HR

Employee hierarchy, attendance policy math, leave rules/privacy, and exit-core rules have strong unit/integration evidence. Exit pages and full HR journeys were not rendered in this continuation. Retention currently uses last working day as a proxy for closure, which is a real boundary risk against the “12 months after closure” wording (AUD-006).

### Agent Studio

Closed specs, catalog restrictions, compiler repair limits, executor idempotency/caps, publish rules, scheduler logic, imports, webhooks and impact logic are represented by domain tests. Only two Agent Studio browser tests passed; list/studio/review/inbox and real cron journeys remain incomplete (AUD-002, AUD-010). Real-model evaluation remains below the target or incomplete (AUD-009).

### Hiring and candidate portal

Jobs, criteria safety, intake, consent, extraction, evidence status, pipeline, offers and portal isolation have the strongest recorded acceptance evidence. The candidate portal and data-rights behavior still need one complete isolated database/browser run with storage and clock-boundary checks (AUD-011). SMTP delivery and real provider behavior remain configuration-dependent (AUD-012).

### Interview management

Verified or strongly evidenced: interview date parsing in Dhaka time, UTC storage, ICS generation, duplicate scorecard prevention, rating validation, and pure 14-day load calculation.

Confirmed gaps:

- The production scheduler only accepts Admin/Super Admin interviewers; the scorecard helper supports assigned staff, but the guarded entry point does not. This is a concrete authorization/feature mismatch (AUD-003).
- Scheduling does not move SCREEN to INTERVIEW, send the broader follow-up, or prove a candidate notification path. These are scope-sensitive because the PRD/build plan and the broader HR plan differ (AUD-005).
- `interview.scheduled`, `scorecard.added`, and offer verbs are emitted by hiring code but absent from the central `EVENT_VERBS` whitelist, so production audit emission can be silently dropped (AUD-004).
- Rescheduling, cancellation, interview execution state, duplicate submission at the full route, candidate communication, and a full decision journey were not verified. Treat broader-plan items as proposed until the product scope is approved.

## UI/UX audit

Observed: the setup entry screen has clear hierarchy, a visible primary CTA, a secondary demo action, and visible focus around the primary button after hydration. The initial “Hello” frame is a loading state that should be intentional and documented.

Not yet proven: dashboard/sidebar consistency across roles, all HR/hiring/agent pages, empty/error states, mobile breakpoints, keyboard-only completion, contrast across the full app, native Bangla font rendering, and candidate portal responsiveness. Historical axe evidence is useful but does not replace the requested manual/page inventory. Track these under AUD-013; runner separation under AUD-002.

## Environment and deployment audit

| Area | Assessment | Evidence / remaining action |
|---|---|---|
| Dependencies and build | Verified locally | npm install, lint, build and post-build typecheck passed; advisory classification remains AUD-015. |
| Environment template | Not ready | `.env.example` is absent despite README/CI references; AUD-001. |
| Docker Compose | Partially verified | Compose and migration structure are present; a real `up --build` was not run here; AUD-012. |
| Database | Partially verified | Five migrations passed on an isolated PostgreSQL 18 database; upgrade history and clean-machine flow remain open. |
| Demo seed | Partially verified | Historical seed evidence exists; idempotence and process-global demo isolation need a selected topology and rerun. |
| Storage | Partially verified | Local disk is implemented; S3 is not built, and multi-instance safety requires a shared volume constraint. |
| SMTP | Not verified | Mail path is optional; use disposable MailHog for showcase verification. |
| OIDC | Partially verified | Mock provider/browser evidence exists historically; no real provider and current loopback test was sandbox-blocked. |
| AI providers | Partially verified | Mock and fake HTTP/local-model evidence exists; real production provider claim remains open. |
| Tauri | Not verified in this continuation | Shell/configuration exists; packaged desktop startup was not exercised. |
| Clean-machine deployment | Not verified | `docs/deploy.md` explicitly records this as not done. |

## Ticket execution order

1. M0: AUD-001, AUD-002, AUD-016 — make the verification and environment path reproducible.
2. M1: AUD-003, AUD-004, AUD-006, AUD-008, AUD-011, AUD-012 — resolve demonstration-critical role, audit, retention, data-rights and integration risks.
3. M2: AUD-005 and AUD-014 — settle interview/session scope before changing behavior.
4. M3: AUD-013 — complete visual, responsive and accessibility evidence.
5. M4: AUD-009 and AUD-015 — qualify AI claims and dependency risk.
6. M5: AUD-010 — run the final regression and showcase rehearsal after approved fixes.

No ticket should be implemented until the user approves the finalized backlog and any scope decisions identified above.

## Showcase readiness

### Works or is strongly evidenced

Core setup/auth entry, HR policy logic, leave/privacy rules, hiring intake and evidence review, offer state logic, candidate isolation, agent compiler/executor primitives, health reporting, and the interview UTC/ICS primitives.

### Does not yet meet showcase confidence

Assigned interviewer participation, production hiring audit events, full interview journey, clean environment setup, real external integrations, complete data-rights journey, responsive/accessibility coverage, and credible real-model evaluation claims.

### Recommended demo boundary before approval

Use a disposable seeded database, mock AI explicitly labelled as mock, one documented tenant topology, MailHog or no-email claims, and a scripted hiring journey that stops at the verified UTC/ICS step unless AUD-003–005 are approved and completed. Do not present mock evaluation scores as real-model quality.

## Handoff decision

Phase Two audit artifacts are complete. The next action is user approval or revision of the finalized backlog and the scope decisions (interviewer role, automatic stage transition/follow-up, OQ-08 grace period, OQ-09 correction path, and session/OIDC architecture). Implementation must remain stopped until that approval.
