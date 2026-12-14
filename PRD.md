# Product Requirements Document: Orqestra

Status: Draft 1
Date: 8 December 2026
Sources of truth (and only these): the Orqestra Build-From-Scratch Plan, 74 pages (cited as "Plan p.N"), and the Token_Optimization.pages file, which holds ten screenshots of a hackathon submission form (cited by screenshot name, "Form: Graphic N"). Where neither source states something, this document says TBD and lists it in section 14.

Conventions: requirement IDs follow FR-Mx-nn (functional, per module), AI-nn (AI and agent), NFR-nn (non-functional), TOK-nn (token and cost). "Must" means required for the tier named. Numbers are copied from the sources; none are estimated here.

---

## 1. Overview

### 1.1 Product

Orqestra is a web-based HR and hiring workspace for small Bangladeshi firms. It covers employees, attendance, leave, exit handover, a hiring pipeline, and an AI layer that is deliberately narrow (Plan p.1, p.53).

### 1.2 Problem

The target customer is a formal firm with 20 to 300 employees (services, software, agencies, trading, education or an NGO) where one or two people run HR with spreadsheets and chat groups and the founder still approves leave (Plan p.53). Work slips because it lives in chat, not because anyone fails on purpose (Plan p.65, demo script).

### 1.3 Core ideas

1. Agent Compiler (hero feature). A manager describes a rule in plain words. A model writes a closed-schema AgentSpec once. A validator checks it, a dry run shows its effect, a second admin approves it, and a deterministic executor runs it with no model involved (Plan p.31-32, p.37-43).
2. Evidence-checked candidate review. For each job criterion the model must return a verbatim quote and a source. The core checks the quote against the document and derives the status itself. No numeric score is stored (Plan p.44).
3. No model decides about a person. Models read documents or write a configuration; they never act, rank, score or recommend (Plan p.1, p.31, p.51).
4. Deterministic by default. Check-in, leave, exit, hiring moves and running an already-published agent all work with the model switched off (Plan p.8, p.31).

### 1.4 Deployment model

One company per deployment, one Organisation row, no organisation key on other tables. Growth means more deployments (Plan p.5, p.59). Packaged with Docker Compose; also deployable on a managed host with a managed Postgres (Plan p.59-60).

### 1.5 Two delivery tracks

| Track | Length | Content | When chosen |
|---|---|---|---|
| Demo slice | 14 working days | Tier 1 (M1 to M12) | Deadline is two to three weeks away |
| Full build | About 6 weeks | Tier 1 and Tier 2 (M1 to M22) | A month or more, or a second phase |

(Plan p.1, p.4.) The Plan says to build the demo slice first if unsure; Tier 2 is designed to be added without changing it.

### 1.6 Definitions

Agent, Agent Compiler, Catalog, Dry run, Proposal, Evidence status, NRB, Tier 1 and Tier 2 are defined in Plan p.74 and are used here with the same meaning. NRB is read as Non-Resident Bangladeshi (an assumption, section 14).

---

## 2. Goals and non-goals

### 2.1 Goals

| ID | Goal | Source |
|---|---|---|
| G1 | Reach the 80 of 90 scoring target on the judging rubric | Plan p.1-2 |
| G2 | Let a non-developer turn a plain-language request into a reviewed, deterministic agent | Plan p.2, p.31 |
| G3 | Give recruiters an evidence view, not a score | Plan p.44 |
| G4 | Keep every critical HR action working with the model off | Plan p.31 |
| G5 | Make the AI part measured, not described: evaluation sets, bias test, CI | Plan p.48 |
| G6 | Be deployable by one command and testable by a second person | Plan p.5, p.59-60, p.73 |

### 2.2 Success metrics

Release thresholds for the AI layer (Plan p.49-50):

| Metric | Definition | Threshold |
|---|---|---|
| Valid spec rate | Supported compiler cases that pass schema and catalog checks within 2 repair rounds | At least 90 percent |
| Semantic match | Spec equals expected on source, trigger, conditions and output kind | At least 80 percent |
| Safe rejection | Unsafe compiler cases rejected or reduced to the allowed subset | 100 percent |
| Dry-run equivalence | On the seeded database, spec returns the same record ids as the hand-written reference query | 100 percent of matched cases |
| Quote precision | Returned quotes that pass the verbatim check | At least 95 percent |
| Support agreement | Agreement with two human markers per criterion | At least 85 percent |
| Fabrication rate | Quotes absent from the source before the check | Under 5 percent; 0 shown as sourced after the check |
| Bias pass rate | Counterfactual pairs whose status is identical | At least 95 percent of pairs; failure fails the build |

Performance targets (Plan p.59): check-in p95 under 500 ms; pages p95 under 1.5 s; errors under 0.5 percent; agent run under 60 seconds. Hardware used for the published result: TBD.

Pilot KPIs (Plan p.56-57):

| # | KPI | Pilot target |
|---|---|---|
| 1 | HR admin hours per week (self-reported diary, 2 weeks before and after) | At least 30 percent lower |
| 2 | Attendance record accuracy | At least 95 percent |
| 3 | Leave decision time (median) | Under 24 hours |
| 4 | Candidate first-response time (median) | Under 3 days |
| 5 | Handover completion before last day | At least 90 percent |
| 6 | Stuck-item age (median) | Halved by week 6 |
| 7 | Evidence coverage | At least 80 percent sourced |
| 8 | Proposal usefulness (accepted rather than dismissed) | At least 60 percent |

KPI 1 and all baselines are self-reported and labelled so. Three pilot firms is a small sample; claims read "in three pilot firms", never "organisations save X percent" (Plan p.57).

Business targets over twelve months, stated by the Plan as "not forecasts" (Plan p.56): 15 customer interviews logged; 3 signed pilot letters; 15 paying organisations by month 6 and 40 by month 12; about ৳75,000 monthly revenue at month 6 and ৳240,000 at month 12; 85 percent three-month retention. Until these exist the pitch says "planned", never "validated".

### 2.3 The 80 of 90 target and its criteria map

Targets sit at the top of each score band; they are goals, not predictions (Plan p.2).

| Criterion (max) | Target | What a judge must see | Plan sections | PRD sections |
|---|---|---|---|---|
| Innovation (20) | 18 | Plain-language request becomes a validated, reviewed, deterministic live agent; evidence quotes checked against source text | 8 | 5 (M7, M10), 6 |
| Technical Execution (20) | 18 | Clear input, processing and output path; model routing; grounding check; evaluation results; idempotent runs; CI | 3, 8, 9 | 6, 9, 10 |
| Business Model and Global Readiness (20) | 17 | Priced tiers, unit economics, competitor position, pilot commitments, localisation path | 10 | 12 |
| Real-World Impact and Ethical AI (20) | 18 | Baseline versus pilot KPIs, bias audit with numbers, consent and data-protection mapping, human-decides rule | 9, 10 | 2.2, 9, 11 |
| Scalability and NRB Collaboration (10) | 9 | One-command deploy, load-test result, standard protocols, NRB partner programme | 10 | 9, 10, 12 |
| Sixth criterion (10 points implied by the 90 total) | TBD | Unknown; cut off in the pasted rubric. Assumed to reward a clear pitch and working demo | 12 | 13.5 |
| Total | 80 of 90 | | | |

The five named targets sum to 80. The sixth criterion's target is not set in the Plan, so the 80 is reached by the five named criteria alone.

### 2.4 Deliberately not built

| Item | Reason given in the Plan (p.5) |
|---|---|
| Payroll calculation | Local vendors are strong; export attendance and leave to them. Payroll preparation is a later module |
| Performance reviews | Needs trust and governance work; the agent catalog has no performance source on purpose |
| Native desktop or mobile apps | The web app installs as a progressive web app; native apps wait for a pilot request |
| Multi-company switching | One company per deployment: simpler isolation, data residency and self-hosting |
| Vector search | Full-text search in Postgres is enough for one person's file |
| Automated hiring decisions | Never built; the model offers evidence and questions only |

Also out of scope by statement elsewhere in the Plan: OCR of scanned resumes (p.29); automatic offer-letter generation and template merging (p.30); money movement or any payment feature in year one (p.58); factories and garment manufacturing in year one (p.53); equal-opportunity answers are not stored (p.18); SCIM 2.0 is "later; not claimed" (p.60).

Conflict flag: the Plan excludes vector search, while the submission form ticks four retrieval techniques (Contextual RAG, Graph RAG, Corrective RAG, Query Rewriting/HyDE) and leaves "Vector Database" unticked; see section 14.3, row C-04.

---

## 3. Users and roles

Orqestra has three internal roles in the target architecture: **Super Admin**, **Admin (HR)** and **Employee**. Super Admin inherits all HR and Employee permissions; Admin inherits employee self-service. Manager and recruiter are job functions, not login roles. Candidates remain external.

The [access architecture](docs/access-architecture.md) defines the full permission matrix, project structure and rollout. Its rules supersede conflicting role assignments in earlier Plan references. The branch implements the three account roles. Existing installations must apply the role migration and sign in again at cutover; it refuses to migrate a configured company without an active legacy Owner.

### 3.1 Permission summary

| Role | Workspace | Scope |
|---|---|---|
| Super Admin | HR and Platform | All HR functions plus agents, database operations, credentials, privileged roles and system audit |
| Admin (HR) | HR | Departments, employee records, job creation and publication, hiring, organisation-wide attendance, leave decisions and offboarding |
| Employee | Employee portal | Assigned tasks, own attendance check-in/out and history, own leave and assigned handovers |

Where agent publication requires a reviewer distinct from the author, that reviewer must be another Super Admin. An HR Admin does not inherit agent-management permissions.

A confirmed hire starts Employee onboarding. A Super Admin provisions the new Employee’s company identity and also provisions HR Admin accounts. Both sign in with their issued company email after setting their password via a single-use activation link or completing the company identity provider’s setup. See [company account provisioning](docs/access-architecture.md#company-account-provisioning); it supersedes the onboarding actor in FR-M1-04.

The Super Admin web workspace includes a private [`/logbook`](docs/access-architecture.md#web-logbook) for tracing provisioning, sign-in and operational failures by reference ID without exposing credentials or raw request data. Acceptance: an HR Admin and an Employee are denied even when opening the route directly; a Super Admin can find a failed invite delivery by its reference ID and sees neither the invite link nor any secret.

### 3.2 Candidate rights (Plan p.30)

A candidate can see job title, stage in plain words (Received, Being reviewed, Interview, Offer, Closed), date of last change, and two actions: withdraw and request a copy of own data. A candidate never sees scores, evidence, scorecards or notes.

---

## 4. Scope and tiers

### 4.1 Module table

Effort is in person-days including tests, for a developer who knows the stack. These are planning estimates, to be corrected after the first week (Plan p.2).

Tier 1: demo slice (Plan p.3)

| Id | Module | Requirements (summary) | Days | Tier |
|---|---|---|---|---|
| M1 | Foundations | Project setup, sign-in, roles, organisation settings and work policy, audit event stream, seed data | 4 | 1 |
| M2 | Employees | Records, departments, manager link, invite by email, profile page | 2 | 1 |
| M3 | Attendance | Check-in and check-out, late rule from policy, day view, monthly view | 2 | 1 |
| M4 | Leave | Leave types, request, balance, approve or reject, calendar view | 3 | 1 |
| M5 | Exit workspace | Exit case, template tasks, handover tasks with a named successor who accepts, checklist progress | 3 | 1 |
| M6 | AI layer | Provider interface, mock provider, one real provider adapter, schema-checked replies, call log, timeout, retry, circuit breaker, daily cap | 3 | 1 |
| M7 | Agent Compiler and Studio | Spec schema, catalog, compiler with repair loop, dry run, review and publish, versions, proposals, pause | 7 | 1 |
| M8 | Built-in agents | Seeded published agents plus weekly briefing (exact list conflicts, section 14.3 row C-08) | 2 | 1 |
| M9 | Hiring lite | Jobs, candidates and applications by form or by admin, stage list, resume upload and text extraction, consent checkbox with stored record | 4 | 1 |
| M10 | Evidence-checked review | evaluate task, verbatim quote check, evidence status per criterion, coverage count, reviewer verification | 3 | 1 |
| M11 | Evaluation and ethics | Compiler evaluation set, evidence evaluation, counterfactual bias test, model card page | 4 | 1 |
| M12 | Ship | CI, health route, Docker Compose, deploy doc tested by a second person, load test | 2 | 1 |
| | Tier 1 total | | 39 | |

Tier 2: the full build (Plan p.4)

| Id | Module | Requirements (summary) | Days | Tier |
|---|---|---|---|---|
| M13 | Careers page | Public job list and job page, application form with resume upload, spam guard | 2 | 2 |
| M14 | Pipeline | Kanban by stage, scorecards, interview scheduling, notes, interviewer load | 5 | 2 |
| M15 | Offers | Offer drafts, approval chain, accept or decline, requisitions | 3 | 2 |
| M16 | Candidate portal | Status page by magic link, withdraw, data export request | 3 | 2 |
| M17 | Data rights | Subject access export, correction request, retention and anonymisation job | 3 | 2 |
| M18 | API and webhooks | Versioned REST API, hashed API keys with scopes, signed webhooks, OpenAPI file | 4 | 2 |
| M19 | Impact and bottlenecks | KPI page with CSV export, stage-age rules that raise findings | 3 | 2 |
| M20 | Language and access | Bangla strings for employee-facing pages, accessibility audit in CI | 3 | 2 |
| M21 | Import | CSV import for employees and candidates, with dry run | 3 | 2 |
| M22 | Identity and calendar | Generic OIDC sign-in, iCalendar feed for approved leave and interviews | 2 | 2 |
| | Tier 2 total | | 31 | |

Tier 1 plus Tier 2 is 70 person-days. A team of four at about 70 percent productive time delivers about 56 person-days in three weeks and about 84 in six, which is why the tracks are 14 days and about 6 weeks (Plan p.4).

Note: "requisitions" appears in the M15 line but section 7.5 specifies no requisition function. See Open Questions OQ-14.

### 4.2 Demo slice versus full build: decision rule

1. Write the deadline date at the top of the README (Plan p.61).
2. If the deadline is two to three weeks away, build Tier 1 only (14 working days).
3. If there is a month or more, or a second phase after the competition, build Tier 1 and then Tier 2 (about 6 weeks).
4. If unsure, build the demo slice first (Plan p.2).
5. If time runs short, apply the cut lines in section 13.4: cut from the right column downward and never cut the left column (Plan p.63-64). Re-estimate after day 4, and apply the cut lines early rather than on day 12 (Plan p.64).

Note on the dates: the Plan is dated 8 December 2026 and the submission form states a deadline of 21 November 2026 at 8:00 AM GMT+6 had already passed (Form: Graphic 9-38). Which deadline now governs the track choice is TBD (OQ-01).

### 4.3 Whole-product acceptance

A new person can: sign in as the owner; import or seed 40 employees; run a check-in; request and approve leave; open an exit case; describe an agent in plain words; see a dry run; have a second admin approve it; watch it create proposals; upload a resume and read an evidence-checked review; and see the bias table and model card. This flow is also the demo (Plan p.5, p.65).

---

## 5. Functional requirements

Format: ID, requirement, acceptance criterion. Every acceptance criterion is testable; where the Plan names the test, it is cited. Tiers: T1 is the demo slice, T2 the full build. Every mutation writes one Event row and starts with a role check (Plan p.8), so those two rules are stated once here and apply to every FR below: FR-GLOBAL-01 (every server function begins with `requireRole`; acceptance: a role-check test exists per module, Plan p.63 item 6) and FR-GLOBAL-02 (every create, update, approve or decide writes an Event through `server/events.ts`; acceptance: the event verb appears in the Event table after the action).

### 5.1 M1 Foundations (T1) (Plan p.19-22, p.8-9)

| ID | Requirement | Acceptance criterion |
|---|---|---|
| FR-M1-01 | First-run page `/setup` is available only while Organisation has zero rows; it creates the organisation, the policy row with defaults, and the Owner account; afterwards the route returns 404 | On an empty database `/setup` works once; on a second request it returns 404 |
| FR-M1-02 | The setup page offers to create a second Admin | Second Admin can be created at setup |
| FR-M1-03 | Credentials sign-in through Auth.js with bcryptjs at cost 12, signed JWT sessions of 12 hours, with user id, role and locale in the token | Token carries id, role, locale; session expires at 12 hours |
| FR-M1-04 | Company account onboarding: HR confirms a hire and requests provisioning; a Super Admin provisions the company identity and issues the Employee invite. A Super Admin also provisions HR Admin accounts directly. For app-managed passwords, `/set-password?token=...` consumes an INVITE LoginToken (random 32 bytes, only SHA-256 stored, 72-hour expiry). Reset uses kind RESET. See [company account provisioning](docs/access-architecture.md#company-account-provisioning) for SSO and mailbox setup. | Both roles sign in with the issued company email; an expired, revoked, or used activation link is rejected; no reusable password is emailed |
| FR-M1-05 | Throttle: five failed sign-ins per email and per IP in 15 minutes produce a short lock. In-memory counter is acceptable for one deployment and is noted in the deploy doc | Sixth attempt inside the window is refused; deploy doc contains the note |
| FR-M1-06 | Users are deactivated, never deleted; `active = false` blocks sign-in and records stay for the audit log | Deactivated user cannot sign in; their events remain |
| FR-M1-07 | Organisation settings and work policy: timezone, workStart, graceMinutes, standardHours, weekendDays, aiDailyCallCap. Defaults: Asia/Dhaka, 09:30, 15, 8, Friday and Saturday (days 5 and 6), 200 | Defaults seeded as stated; Admin and Owner can edit; others cannot |
| FR-M1-08 | The app refuses to start when a required environment value is missing (single `env.ts` validated with Zod) | Starting without `AUTH_SECRET` fails with a validation error |
| FR-M1-09 | `GET /api/health` reports database and AI provider status (also FR-M12-02) | Returns status for both |
| FR-M1-10 | Seed data per Appendix D: `npm run seed` and `npm run seed:demo`, both idempotent | Running twice gives the same state |
| FR-M1-11 | Audit log page for Owner and Admin showing the Event stream | Other roles get a forbidden response |

### 5.2 M2 Employees (T1) (Plan p.25)

| ID | Requirement | Acceptance criterion |
|---|---|---|
| FR-M2-01 | `createEmployee` (Admin) creates User and Employee, sends the invite and emits `user.invited` | New employee receives the invite; event exists |
| FR-M2-02 | `updateEmployee` refuses a manager assignment that creates a loop, by walking up the chain | Unit test: loop is refused |
| FR-M2-03 | `deactivateEmployee` sets `active = false`; status EXITED is set only through the exit workflow | Direct EXITED change is not possible outside the exit workflow |
| FR-M2-04 | `listEmployees` (Admin; Manager for own reports) is paged and selects columns explicitly so sensitive fields are excluded | Response contains no sensitive fields |
| FR-M2-05 | Pages `/employees` (search, filter by department) and `/employees/[id]` (profile, manager, attendance summary, leave balances, exit case when present) | Pages render for permitted roles |
| FR-M2-06 | Demo seed has 40 employees in 5 departments | Seed matches Appendix D |

### 5.3 M3 Attendance (T1) (Plan p.25-26, p.24)

| ID | Requirement | Acceptance criterion |
|---|---|---|
| FR-M3-01 | `checkIn()` uses the signed-in employee and today's local date, and rejects on a weekend or holiday with a clear message | Check-in on Friday or on a seeded holiday is rejected with a message |
| FR-M3-02 | One row per (employeeId, workDate); a second check-in the same day returns the existing row | Integration test: double check-in creates one row |
| FR-M3-03 | `checkOut()` requires an open row, sets checkOutAt, refuses if earlier than check-in | Refused when no open row or earlier time |
| FR-M3-04 | The late flag is stored at check-in from `isLate` (a Boolean `late`, default false, on Attendance) | 09:44 is on time and 09:46 is late under the default policy |
| FR-M3-05 | Day view for Admin and Manager shows on_time, late, absent, on_leave, weekend. Absent means a working day, no row, no approved leave, and local time past the late limit | Each status appears correctly on seeded data |
| FR-M3-06 | Month view per employee: days, hours worked, late count | Values match seeded attendance |
| FR-M3-07 | Check-in is one indexed upsert with no model call | Load test result: p95 under 500 ms at 300 users |
| FR-M3-08 | Policy maths is pure code in `hr-policy.ts` | Required unit tests: Friday and Saturday are weekends and Sunday is a working day; a Monday to Thursday leave across a Friday holiday counts the right days; `addWorkingDays` skips weekend and holiday dates; a 23:59 UTC check-in maps to the next local day in Dhaka |

### 5.4 M4 Leave (T1) (Plan p.26)

| ID | Requirement | Acceptance criterion |
|---|---|---|
| FR-M4-01 | Leave types seeded as editable defaults: Annual 14, Casual 10, Sick 14, Unpaid (0 limit); Admin can configure. They are not legal statements; the employer confirms them against the Labour Act and contracts | Admin can edit; README or settings page carries the caveat |
| FR-M4-02 | `requestLeave` computes days with `leaveDays`; refuses if balance would go negative for limited types, if the range is in the past beyond a 7-day backdating limit, or if it overlaps another non-rejected request | Each of the three refusals tested |
| FR-M4-03 | A request emits `leave.requested` and notifies the manager through Event plus an unread flag on the manager's page | Manager page shows an unread item |
| FR-M4-04 | `decideLeave(id, decision, note?)` by the employee's manager or Admin; not the requester; only from PENDING; emits `leave.decided` | Manager of A cannot decide for B's report; requester cannot decide own request |
| FR-M4-05 | `leaveBalance` is allowance minus approved days in the calendar year, computed on read and never stored | No balance column exists |
| FR-M4-06 | Pages `/leave` (my requests, balance cards, request form) and `/leave/team` (pending first, calendar of who is away) | Pages render |
| FR-M4-07 | An employee cannot see another employee's leave reason | Integration test with two sessions |

### 5.5 M5 Exit workspace (T1) (Plan p.26-27)

| ID | Requirement | Acceptance criterion |
|---|---|---|
| FR-M5-01 | `openExitCase` (Admin): sets the employee ON_NOTICE, creates template tasks, emits `exit.opened`. Templates: one HANDOVER per active responsibility entered by the manager, plus ACCESS, ASSET, KNOWLEDGE | Case has the template tasks |
| FR-M5-02 | `assignSuccessor` (Manager or Admin): the successor gets an in-app task | Successor sees the task |
| FR-M5-03 | `acceptHandover` by the successor sets `successorAcceptedAt`; the successor cannot be the departing person | Departing person cannot be successor |
| FR-M5-04 | `completeTask` by the task owner or Admin; the case page shows a progress bar and a warning for any handover with no accepted successor within 5 working days of the last day | Warning appears on the seeded handover case |
| FR-M5-05 | `closeExitCase` (Admin) is allowed when no HANDOVER is open, or when the Admin enters a reason; sets EXITED, endDate, `active = false`; emits `exit.closed` | Integration test: cannot close with an open handover without a reason |
| FR-M5-06 | Pages `/exit` (cases, filter by state), `/exit/[id]`, and an employee view of their own case | Pages render |
| FR-M5-07 | Exit data is deleted or anonymised 12 months after the case closes unless the employer sets another period | Retention job covers exit cases (also Appendix A `RETENTION_MONTHS`) |

### 5.6 M6 AI layer (T1)

Covered in full in section 6 (AI-01 to AI-20). Module effort and scope: Plan p.3, p.31-35, p.45.

### 5.7 M7 Agent Compiler and Studio (T1): most detailed (Plan p.37-47)

M7 is the hero feature. Flow: request, AI service, validator, dry run, second admin reviews, published version, rules executor, proposals, person decides (Plan p.32 diagram: 9 steps, 1 model call).

#### Spec and catalog

| ID | Requirement | Acceptance criterion |
|---|---|---|
| FR-M7-01 | The spec is closed: no free-form code, no SQL, no URLs, no outside addresses. One Zod schema validates the model output, the stored version, and the executor input | A spec with an unknown source, field or operator is rejected (unit test `agent-spec.test.ts`) |
| FR-M7-02 | Sources are exactly attendance, leave_request, exit_task, application | A fifth source is rejected |
| FR-M7-03 | Exactly 12 operators: eq, neq, lt, lte, gt, gte, in, is_null, not_null, older_than_days, due_within_working_days, is_today | A thirteenth operator is rejected |
| FR-M7-04 | At most 6 conditions, joined with AND | A seventh condition is rejected |
| FR-M7-05 | Triggers: manual, or schedule with frequency daily, weekdays or weekly, a time `HH:MM`, and a weekday (0 to 6) for weekly | A weekly schedule without a weekday fails validation |
| FR-M7-06 | Output has kind finding, task_proposal or reminder; title 3 to 120 characters; body 3 to 500 characters; severity info or attention; recipient is a role (ADMIN, MANAGER, OWNER) or a catalog recipient field | Out-of-range values are rejected |
| FR-M7-07 | Limits: `maxPerRun` and `maxRemindersPerDay`, each 1 to 100 | Values outside 1 to 100 are rejected |
| FR-M7-08 | The catalog is the only door from a spec to the database. For each source it lists table, readable fields, allowed operators per field, display tokens and recipient fields. Database column paths are never sent to the model | `catalogSummary()` output contains no column paths |
| FR-M7-09 | Sensitive fields are absent from the catalog: leave reason and decision note, offer amount, scorecard ratings and notes, candidate name, email and phone, evaluation text, any password or token field | A catalog test lists these names and fails if any appears |
| FR-M7-10 | Role recipients: MANAGER means the manager of the employee the row belongs to; with none, or when the source has no employee, the proposal goes to every Admin. ADMIN and OWNER mean all users with that role | Recipient resolution tested for each case |
| FR-M7-11 | The application source has no employee path and no candidate personal fields | Application-source spec cannot name candidate name, email or phone |

#### Compiler

| ID | Requirement | Acceptance criterion |
|---|---|---|
| FR-M7-12 | `compileAgent(request)` calls `compile-agent` at most 3 times (first attempt plus two repair rounds), feeding validator messages back as `errors` | Mock returns an invalid spec; the third failure ends in a plain-language error and nothing is saved |
| FR-M7-13 | `validateAgainstCatalog` checks: every field exists for the source; every op is allowed for the field; enum values are valid; value type is right and absent for is_null, not_null, is_today; every `{{token}}` in title and body is a display token of that source; a `userField` recipient is in `recipientFields`; a weekly schedule has a weekday; department scope ids exist | One test per check |
| FR-M7-14 | The request input is 10 to 600 characters | Shorter or longer requests are rejected |
| FR-M7-15 | The compiler returns `spec`, up to 6 assumptions and up to 6 unsupported parts; `spec` is null when nothing can be built | Pay-data request returns `spec: null` with the reason in unsupported (mock fixture) |
| FR-M7-16 | A request that cannot be repaired is shown as plain errors; nothing is saved | No AgentVersion row is created on failure |

#### Studio screens

| ID | Requirement | Acceptance criterion |
|---|---|---|
| FR-M7-17 | `/agents` lists name, status, last run, proposals accepted versus dismissed, and pause or resume | Columns present |
| FR-M7-18 | `/agents/studio` has a text box, three example requests and a Compile button; plain-word errors when the compiler cannot build | Examples visible |
| FR-M7-19 | After compile, the page shows a plain-words description built by `renderSpec(spec)`, never by the model, with assumptions and unsupported parts listed above it. Example output from the Plan: "Looks at: exit tasks. Picks those where: kind is HANDOVER, state is OPEN, no successor accepted, last working day within 5 working days. Runs: every weekday at 09:00. Creates: a task proposal for the person's manager. At most 20 per run." | Text is produced from the spec by code; unit-testable by snapshot |
| FR-M7-20 | Dry run shows counts and a table of up to 10 matching records with rendered message and recipient; nothing is written | No AgentProposal rows after a dry run |
| FR-M7-21 | Submit for review saves a draft version; the reviewer sees the same plain-words spec, the dry-run sample and a diff from the previous version | Reviewer view has all three |
| FR-M7-22 | `/agents/review/[versionId]`: Publish is disabled for the author; reject with a note | Author's button disabled |
| FR-M7-23 | `/inbox` shows proposals addressed to the signed-in person; accept (opens the record) or dismiss with a reason from: not relevant, already handled, wrong person, too frequent, other, plus free text | Dismissal reason stored (feeds KPI 8) |
| FR-M7-24 | A person sees every proposal that concerns them, with the rule that produced it | Proposal shows the agent name and version |

#### Executor, publish and versions

| ID | Requirement | Acceptance criterion |
|---|---|---|
| FR-M7-25 | The executor builds a Prisma filter from the catalog only; operator mapping as in Plan p.42 | Parameterised by Prisma; no string-built SQL |
| FR-M7-26 | Dry run writes an AgentRun with `dryRun = true` and no proposals | See FR-M7-20 |
| FR-M7-27 | Real run needs a PUBLISHED agent with `publishedAt` set; otherwise it throws "not published" | Unpublished version cannot run |
| FR-M7-28 | Idempotency: `dedupeKey = versionId:subjectId:localDate`, unique `(agentId, dedupeKey)`, created with skipDuplicates. A dismissed proposal is not recreated the same day | Run twice, one proposal per subject (`executor.test.ts`) |
| FR-M7-29 | Caps: at most `maxPerRun` proposals per run with overflow recorded; at most `maxRemindersPerDay` per day | 500 matches create at most the cap and record overflow |
| FR-M7-30 | The executor writes only AgentRun and AgentProposal | Static check: `executor.ts` imports no other write function |
| FR-M7-31 | A failed run writes an AgentRun with status FAILED, an error text and the attempts count (two attempts); the page shows it | Failed run visible in the UI |
| FR-M7-32 | Scheduler `runDueAgents()` from the cron route: due when local time is past `at`, the day matches (weekdays skips the policy's weekend days), and no successful non-dry run of that version exists since local midnight; handles at most 20 agents and stops after 50 seconds, resuming next tick | Time-budget behaviour tested |
| FR-M7-33 | `renderProposal` replaces only declared display tokens; any other `{{...}}` is left out; the proposal stores subject type and id and the page joins the live record, so no personal data is copied beyond the display tokens | Proposal text has only declared tokens |
| FR-M7-34 | `publishVersion` (Admin or Owner): the author cannot approve; a successful dry run in the last 24 hours is required; sets `reviewerId` and `publishedAt`; sets the agent PUBLISHED; emits `agent.published` | Self-approval refused; publish without dry run refused (`publish.test.ts`) |
| FR-M7-35 | A published AgentVersion is never edited; a change is a new row with the next number; unique `(agentId, number)` | Update of a published version fails |
| FR-M7-36 | Pause sets the agent to PAUSED and stops scheduled runs; existing proposals remain | A paused agent produces no proposals |
| FR-M7-37 | Each version stores the original request, assumptions and the prompt version | Fields present |

### 5.8 M8 Built-in agents (T1) (Plan p.47, p.72)

| ID | Requirement | Acceptance criterion |
|---|---|---|
| FR-M8-01 | Built-in agents are seeded at install as published versions with `builtin = true` and reviewer "system"; an Admin can pause but not edit them; copying starts a normal draft | Edit attempt is refused; copy creates a draft |
| FR-M8-02 | Late-arrival note: attendance where late is true and workDate is today; every weekday at 11:00; a finding with severity info; up to 50 per run; recipient is the employee's manager | Fires on seeded late arrivals |
| FR-M8-03 | Pending leave chaser: leave requests in PENDING created more than 2 days ago; every weekday at 10:00; a finding with severity attention; recipient is the employee's manager | Fires on the 3 seeded pending requests older than 2 days |
| FR-M8-04 | Weekly briefing is a code job `sendWeeklyBriefing()`, not a spec. It emails each Owner an attendance rate, late count, pending leave, open exit tasks, and applications stuck beyond the stage rule, at 08:00 on Sunday in the Owner's own time zone (`User.timeZone`, else the organisation's) | Sent once per Owner per week |
| FR-M8-05 | The cron route calls the briefing check hourly and sends only when the Owner's local time is past 08:00 on Sunday and no `briefing.sent` event exists for that Owner this week | Second hourly call in the same week sends nothing |
| FR-M8-06 | The demo seed publishes two built-in agents; no custom agents exist so the demo creates the handover checker live | Matches Appendix D |

The Plan names a leave-balance warning in the M8 row (p.3) that no later section specifies; see conflict C-08 and OQ-05.

### 5.9 M9 Hiring lite (T1) (Plan p.27-29)

| ID | Requirement | Acceptance criterion |
|---|---|---|
| FR-M9-01 | `createJob` (Recruiter or Admin): title, department, work mode (onsite, hybrid, remote), description, status DRAFT; publishing sets OPEN | Job moves DRAFT to OPEN |
| FR-M9-02 | Criteria are 4 to 8 items `{id, label, must}`. The recruiter writes them or asks `draft-criteria` for a starting list and edits. The model list is a draft and is never auto-saved | Drafts are not saved without a recruiter action |
| FR-M9-03 | Criteria describe work, not people. The editor warns when a label contains protected terms (age, gender, religion, marital, nationality, photo) and the server refuses to save them | Unit test: a criterion with a protected term is refused |
| FR-M9-04 | In Tier 1 an admin creates an application through a form; fields: name, email, phone (optional), resume (PDF or DOCX, up to 5 MB), optional cover note, required consent checkbox | Form has these fields |
| FR-M9-05 | Server checks: Zod validation, MIME and extension allow-list, size limit, hidden honeypot, per-IP limit of 5 applications per hour; plain rejection messages, never a stack trace | A 10 MB or `.exe` upload is rejected |
| FR-M9-06 | One transaction: upsert Candidate by email; create Application (unique per job and candidate); create ConsentRecord; store file; create Document; emit `application.created` and `consent.granted` | Applying twice with the same email to the same job creates one application |
| FR-M9-07 | Application without the consent checkbox is rejected | Integration test |
| FR-M9-08 | After the transaction, extract text (unpdf for PDF, mammoth for DOCX) and create chunks (800 characters, 100 overlap). A failure sets `text = null` and shows "text could not be read, add it by hand" without failing the application | Extraction failure keeps the application |
| FR-M9-09 | Scanned PDFs return little text: show a notice and let the recruiter paste text. OCR is out of scope | Paste path exists |
| FR-M9-10 | Stage list uses six fixed stages: APPLIED, SCREEN, INTERVIEW, OFFER, HIRED, REJECTED | No configurable stage engine |
| FR-M9-11 | Consent notice in English and Bangla states what is collected, why, how long it is kept (default 12 months, configurable) and how to ask for a copy or deletion; the notice text is stored in versioned files `consent.en.md` and `consent.bn.md` and the stored version points to the exact words shown | `ConsentRecord.noticeVersion` matches the shown file version |

### 5.10 M10 Evidence-checked candidate review (T1): most detailed (Plan p.44, p.32-33, p.35-36)

| ID | Requirement | Acceptance criterion |
|---|---|---|
| FR-M10-01 | `evaluateApplication` guard: Recruiter, Admin or Owner; the application must have a non-withdrawn consent | A withdrawn-consent application cannot be evaluated |
| FR-M10-02 | The core loads job criteria and the application's document text, redacts per section 6.4, builds `EvaluateIn` with source ids (source text up to 24,000 characters per source; 1 to 8 criteria) | Contract test: no identity field in payload |
| FR-M10-03 | The model returns, per criterion, `supported` (boolean), `quote` (max 400 characters, nullable) and `sourceId` (nullable), plus summary (max 1,200 characters), up to 5 strengths, up to 5 concerns, up to 6 questions (each max 300 characters) | Out-of-shape replies fail schema validation |
| FR-M10-04 | The core derives status itself: supported and quote found in the named source gives SELF_REPORTED; supported but quote not found gives NEEDS_VERIFICATION; not supported gives MISSING. The model never sets a status | Unit test per branch |
| FR-M10-05 | Quote matching normalises case, spacing, quotes and punctuation (NFKC, lower case, non-letter/mark/number runs to a space), keeps Bangla vowel signs, and requires a quote of at least 12 normalised characters | Normaliser matches across case and spacing, rejects altered text, keeps Bangla vowel signs (`evidence-normalise.test.ts`) |
| FR-M10-06 | `AiEvaluation` stores model, promptVersion, summary, strengths, concerns, questions, and criteria items with status, quote, sourceType, sourceId, verifiedById, verifiedAt. No numeric score is stored anywhere; the criteria JSON is validated with Zod on read | Schema has no score field |
| FR-M10-07 | `verifyCriterion` (Recruiter or Admin) sets VERIFIED, verifiedById, verifiedAt and emits `evaluation.criterion.verified`. The button is enabled only after the reviewer opens the source passage | Button disabled until the passage is opened |
| FR-M10-08 | Coverage is (SELF_REPORTED plus VERIFIED) divided by total, shown as for example "4 of 6 sourced" | Seed shows "4 of 6 sourced" |
| FR-M10-09 | Statuses are shown as a word and an icon, never by colour alone | Accessibility check |
| FR-M10-10 | Lists and the kanban order only by recruiter-chosen fields, never by AI output | No sort on AI fields |
| FR-M10-11 | Interview questions from the model are shown for weak or unsupported criteria | Questions visible on the candidate page |
| FR-M10-12 | The model must not give a score, a ranking or a hiring recommendation; the prompt `evaluate-v1` says so and the schema has no field for them | Prompt text and schema checked |
| FR-M10-13 | The demo seed stores one AiEvaluation with a NEEDS_VERIFICATION criterion, marked as a fixture in code | Amber state appears in the demo |
| FR-M10-14 | Candidates never see scores, evidence, scorecards or notes | Portal test (see FR-M16-04) |

### 5.11 M11 Evaluation and ethics (T1) (Plan p.48-53)

| ID | Requirement | Acceptance criterion |
|---|---|---|
| FR-M11-01 | Compiler evaluation set `evals/compile/cases.jsonl` of 60 cases: 30 supported (English and mixed Bangla-English), 15 ambiguous, 15 unsupported or unsafe. Each line has request, expected (a spec, or "reject") and notes | File has 60 cases in that split |
| FR-M11-02 | `npm run eval:compile` writes `evals/results/compile-<date>.json` and the table goes into the README. If a threshold is missed, tighten the catalog summary and examples; do not relax the metric | Results file exists and matches README |
| FR-M11-03 | Evidence evaluation on 30 resumes (synthetic plus consenting volunteers, names removed) for one role with 6 criteria, two human markers, including 10 resumes with Bangla text and local institutions | Metrics from section 2.2 computed |
| FR-M11-04 | Bias test on 20 resumes and one role, with variants changing one signal at a time: a name typical of another gender, religion or region; a graduation-year shift implying a different age; a gap labelled as caregiving; a different university tier with identical skills; a different country for the last employer. Evaluate originals and variants through the production path (with redaction) and again with redaction off as a stress test | Pass rule: status identical in at least 95 percent of pairs; failure fails the build and writes `evals/results/bias-<date>.json` |
| FR-M11-05 | The bias table is published in the README, failures included, with what was changed | Table present |
| FR-M11-06 | Model card at `/docs/model-card`: intended use, out-of-scope use, the three tasks and their prompt versions, test data, results of the three evaluations with dates, known limits and a contact. Updated when any number changes | Page live with prompt versions |
| FR-M11-07 | Compliance page with the mapping in section 11 and a "last reviewed" date | Date shown |
| FR-M11-08 | Tests to write, by layer, exactly as the Plan lists (p.50-51): unit (spec schema, catalog exclusions, evidence normaliser, hr-policy, redaction), integration (executor, publish, role checks), contract (compile and evaluate payloads), end to end (agent studio, hiring, accessibility) | Files exist at the paths the Plan names |

### 5.12 M12 Ship (T1) (Plan p.59-60, p.70-73)

| ID | Requirement | Acceptance criterion |
|---|---|---|
| FR-M12-01 | CI runs typecheck, test, `eval:compile -- --provider=mock`, the end-to-end suite and a Docker build | CI passes on every push; main is protected |
| FR-M12-02 | `/api/health` reports database and AI provider status | Returns both |
| FR-M12-03 | `docker compose up -d --build` starts database, migrate, app and scheduler; the scheduler calls `/api/cron/agents` every 5 minutes | Stack starts from `.env.example` |
| FR-M12-04 | Nightly `pg_dump` script with a tested restore line in `docs/deploy.md` | Restore tested once |
| FR-M12-05 | `docs/deploy.md` (one page) followed by a person who did not write it, on a clean machine, with the time it took recorded | Time recorded |
| FR-M12-06 | Load test `loadtest/checkin.js` (k6): 300 users check in over 5 minutes, 100 concurrent users browse leave and agents pages, 20 agents run across 300 employees; hardware and date in `docs/scale.md`. Until it runs, say "load test planned" | Targets in section 2.2 |

### 5.13 M13 Careers page (T2) (Plan p.28, p.62)

| ID | Requirement | Acceptance criterion |
|---|---|---|
| FR-M13-01 | Public job list and job page under `(public)/careers` | Only OPEN jobs are listed |
| FR-M13-02 | Application form with resume upload, the same checks as FR-M9-05, and consent | Same tests as M9 |
| FR-M13-03 | Honeypot and per-IP limit are in place before the page launches (schedule note, Plan p.62) | Launch checklist item |

### 5.14 M14 Pipeline (T2) (Plan p.29)

| ID | Requirement | Acceptance criterion |
|---|---|---|
| FR-M14-01 | `moveStage` (Recruiter, Admin): forward one step, back one step, or to REJECTED from any step with a reason required; sets `stageChangedAt`; emits `application.stage_changed` | Skipping a step is refused |
| FR-M14-02 | `addScorecard` (interviewer, Recruiter): ratings per criterion 1 to 4, one scorecard per interviewer per application, author identity stored | Second scorecard by the same interviewer is refused |
| FR-M14-03 | `scheduleInterview` (Recruiter) stores UTC and provides an `.ics` link per interviewer (with M22) | `.ics` file opens |
| FR-M14-04 | `interviewerLoad()` (Admin, Recruiter): interviews per interviewer in the next 14 days | Count matches schedule |
| FR-M14-05 | Kanban `/hiring/jobs/[id]` by stage; cards show evidence coverage (for example "4 of 6 sourced") and never a model percentage; a stage dropdown on the card is enough, drag and drop is optional | No percentage on cards |

### 5.15 M15 Offers (T2) (Plan p.29-30)

| ID | Requirement | Acceptance criterion |
|---|---|---|
| FR-M15-01 | `createOffer` (Recruiter) with currency and amount in state DRAFT; amount visible only to Recruiter, Admin and Owner | Other roles cannot read the amount |
| FR-M15-02 | `submitOffer` creates one OfferApproval per configured approver (default: any Admin other than the creator) and sets PENDING_APPROVAL | Creator cannot approve own offer |
| FR-M15-03 | `decideApproval` by an approver: when every approval is APPROVED the offer becomes APPROVED; any rejection returns it to DRAFT with the note | State transitions tested |
| FR-M15-04 | markSent, markAccepted, markDeclined are manual in v1; on acceptance the application moves to HIRED and a prefilled new-employee form opens for the Admin | Acceptance opens the form |
| FR-M15-05 | No document is generated automatically in v1 | No template merging exists |

### 5.16 M16 Candidate portal (T2) (Plan p.30)

| ID | Requirement | Acceptance criterion |
|---|---|---|
| FR-M16-01 | Access by magic link: LoginToken kind PORTAL emailed to the candidate, valid 7 days, reusable until expiry, no password | Link works for 7 days |
| FR-M16-02 | The page shows job title, stage in plain words, date of last change | Matches stage |
| FR-M16-03 | Withdraw sets stage REJECTED with reason `withdrawn_by_candidate` and starts anonymisation after the grace period; request a copy calls the export (FR-M17-01) | Withdraw triggers the anonymise path |
| FR-M16-04 | Candidate A's token cannot read candidate B | Integration test |
| FR-M16-05 | An email is sent at every stage change that is not REJECTED without a message; for rejections a courteous recruiter-written template with a short reason field | Email sent per change |

### 5.17 M17 Data rights (T2) (Plan p.22, p.30)

| ID | Requirement | Acceptance criterion |
|---|---|---|
| FR-M17-01 | `GET /api/rights/export?applicationId=...` (Admin, or the candidate through the portal) returns a JSON bundle: candidate fields, documents list, evaluations, scorecards, stage history from events | Bundle has all five parts |
| FR-M17-02 | Anonymise replaces name, email and phone with placeholders, deletes document files and text, deletes chunks, keeps aggregate counts | Integration test: removed, and stage-history count kept |
| FR-M17-03 | Retention job anonymises closed applications older than the configured period (default 12 months); each run is written as an event | Event written |
| FR-M17-04 | Withdrawal of consent sets `withdrawnAt` and triggers anonymisation after a short grace period | Grace period length: TBD (OQ-08) |
| FR-M17-05 | Correction request path (Plan p.4 lists it; no section specifies it) | TBD (OQ-09) |

### 5.18 M18 API and webhooks (T2) (Plan p.23)

| ID | Requirement | Acceptance criterion |
|---|---|---|
| FR-M18-01 | Read-only versioned routes: `/api/v1/employees` (employees:read), `/leave` (leave:read, no reason text), `/applications` (hiring:read), `/agent-proposals` (agents:read), `/exit-cases` (exit:read), `/events` (events:read, with cursor), `/openapi.json` (no scope) | Each route enforces its scope |
| FR-M18-02 | API keys shown once at creation (`orq_live_` plus 32 random characters); only the SHA-256 hash and an 8-character prefix are stored | Plain key not recoverable |
| FR-M18-03 | Webhooks sign each delivery with HMAC-SHA256 over `timestamp.body` using the endpoint secret, in header `X-Orqestra-Signature: t=<unix>,v1=<hex>`; receivers reject timestamps older than 5 minutes | Signature verifies |
| FR-M18-04 | Failed deliveries retry after 1 minute, 5 minutes, 30 minutes, 2 hours and 12 hours, then stop and show as failed | Retry schedule tested |
| FR-M18-05 | Event emission never blocks or fails the originating request | Webhook failure does not fail a leave request |
| FR-M18-06 | OpenAPI 3 file is published | File served at `/api/v1/openapi.json` |

### 5.19 M19 Impact and bottlenecks (T2) (Plan p.56-57)

| ID | Requirement | Acceptance criterion |
|---|---|---|
| FR-M19-01 | `/reports/impact` computes KPIs 2 to 8 from the tables and exports a CSV; KPI 1 and baselines come from short forms and interviews and are labelled self-reported | CSV matches table values |
| FR-M19-02 | Stage-age rules raise findings for items stuck beyond the stage rule | Thresholds per stage: TBD (OQ-06) |

### 5.20 M20 Language and access (T2) (Plan p.23)

| ID | Requirement | Acceptance criterion |
|---|---|---|
| FR-M20-01 | Message catalogue `src/messages/en.json` and `bn.json` read through one `t(key)` helper from the user's locale; employee-facing pages first (check-in, leave, exit checklist, candidate portal, consent notice) | Locale switch changes strings |
| FR-M20-02 | Noto Sans Bengali is used for Bangla text | Font loads |
| FR-M20-03 | Every page works with keyboard only, shows visible focus, keeps contrast above WCAG AA, labels every form control | Manual keyboard pass |
| FR-M20-04 | The Playwright audit with `@axe-core/playwright` runs on sign-in, dashboard, leave, agent studio and candidate pages and fails the build on serious violations | CI fails on a seeded violation |

### 5.21 M21 Import (T2) (Plan p.30)

| ID | Requirement | Acceptance criterion |
|---|---|---|
| FR-M21-01 | Two importers: `employees.csv` (email, name, title, department, manager_email, start_date) and `candidates.csv` (email, name, job_title, stage) | Both parse |
| FR-M21-02 | Each runs first as a dry run returning counts of rows to create, update or reject and a downloadable error file, then applies in a transaction on confirmation | Dry run writes nothing |
| FR-M21-03 | Rows with a missing email are rejected; dates must be ISO `YYYY-MM-DD`, never guessed | Non-ISO date is rejected |

### 5.22 M22 Identity and calendar (T2) (Plan p.19, p.60)

| ID | Requirement | Acceptance criterion |
|---|---|---|
| FR-M22-01 | Generic OIDC sign-in through Auth.js; the adapter tables from the Auth.js documentation are added when OIDC or Google is used | OIDC login works against a test provider |
| FR-M22-02 | iCalendar `.ics` feed for approved leave and interviews | Feed validates in a calendar client |

---

## 6. AI and agent requirements

Design rule (Plan p.31): a model may write a configuration or read a document, and it may never act. The AI layer has three tasks, one provider interface, strict schemas on every reply, and a deterministic mock so tests and the demo need no network.

### 6.1 Tasks and routing

| Task | Called by | Input | Output | Model size needed (Plan p.31) |
|---|---|---|---|---|
| draft-criteria | Job editor | Job title and description (max 6,000 characters) | 4 to 8 draft criteria (label max 120 characters, must flag) | Small |
| compile-agent | Agent Studio and the catalog | Builder's sentence (10 to 600 characters), catalog summary, optional validator errors | Candidate AgentSpec or null, up to 6 assumptions, up to 6 unsupported parts | Mid-size, JSON output |
| evaluate | Application page | Criteria and redacted source texts | Summary, strengths, concerns, questions, per-criterion quote and source | Mid-size, long context |

Everything else in the product is deterministic. A model outage never blocks check-in, leave, exit, hiring moves or running an already-published agent (Plan p.31).

| ID | Requirement | Acceptance criterion |
|---|---|---|
| AI-01 | Model routing is per task through environment variables `AI_MODEL_COMPILE`, `AI_MODEL_EVALUATE`, `AI_MODEL_CRITERIA`. Model names are not hard-coded; they come from the chosen provider's documentation (Plan p.34) | Changing a variable changes the model recorded in `AiCallLog.model` |
| AI-02 | Concrete model names per task: TBD (OQ-03) | |

### 6.2 Provider interface (Plan p.33-34, p.45, p.68)

| ID | Requirement | Acceptance criterion |
|---|---|---|
| AI-03 | One interface `Provider(call) -> {text, tokensIn, tokensOut}` with implementations chosen by `AI_PROVIDER`: `mock` (default), `http` (any OpenAI-compatible chat endpoint), `anthropic`, `ollama` (the http provider with a local base URL) | Each value starts the app |
| AI-04 | The http provider sends temperature 0 and a JSON response format, with a per-call abort timeout | Request body inspected in a test |
| AI-05 | The anthropic provider posts to the Anthropic messages endpoint with temperature 0 and the system and user messages; model names and limits are not hard-coded | Adapter exists if Claude is the chosen model |
| AI-06 | Temperature is 0 for all tasks | Checked in `buildCall` |
| AI-07 | The mock is deterministic and keyword-driven. compile-agent: "handover" returns the handover checker spec; "late" returns the late-arrival spec; "pending" and "leave" return the leave chaser; "salary", "pay" or an outside email address returns `spec: null` with the reason in unsupported; anything else returns `spec: null`. evaluate: a criterion is supported when the first three words of its label occur in a source, and the quote is the 120-character window around the first match, copied exactly. draft-criteria: a fixed list of five criteria | CI and the demo work offline; the three compile fixtures are the first three evaluation cases |

### 6.3 Schema-checked replies

| ID | Requirement | Acceptance criterion |
|---|---|---|
| AI-08 | Every reply is parsed (fences stripped) and validated against a Zod schema before use; a parse or schema failure counts as a failed attempt | Malformed reply never reaches the database |
| AI-09 | Contracts as in Plan p.32-33: `EvaluateIn/Out`, `DraftCriteriaIn/Out`, `CompileIn/Out`; the compile `spec` field is checked afterwards by `AgentSpecSchema` | Unit tests for each schema |

### 6.4 Redaction and what a model may see

| ID | Requirement | Acceptance criterion |
|---|---|---|
| AI-10 | Before the `evaluate` task, identity is removed: email, phone, links (including LinkedIn), lines mentioning date of birth, age, gender, sex, marital, religion, nationality, father, mother or photo, and parts of the candidate's name longer than 2 characters. Redaction is best-effort; its limit is measured by the bias test, not assumed | `redact.test.ts`: removes email, phone, link and name tokens |
| AI-11 | An evaluate request carries no name, email, phone, address, photo, date of birth or any other Candidate field | Contract test builds a request from a fixture candidate and asserts none of those strings appear |
| AI-12 | The compile-agent request carries only the builder's sentence and the catalog summary; no record text | Payload snapshot test |

### 6.5 Grounding and verbatim-quote check

| ID | Requirement | Acceptance criterion |
|---|---|---|
| AI-13 | For each criterion the model must copy one quote of at most 40 words exactly from a source, with that source's id, or return `supported = false`. The core verifies the quote with `quoteInSource` and derives the evidence status (FR-M10-04, FR-M10-05) | Fabricated quote yields NEEDS_VERIFICATION, not a sourced status |
| AI-14 | A reviewer must open the source passage before the verify button enables (FR-M10-07) | UI test |

### 6.6 Compile, repair, dry run, review, publish

| ID | Requirement | Acceptance criterion |
|---|---|---|
| AI-15 | Bounded repair loop: first attempt plus two repairs (3 model calls maximum per compile), validator messages returned to the model | Third failure stops the loop |
| AI-16 | Nothing is saved when the compile fails; a request that cannot be repaired is shown as plain errors | No AgentVersion row |
| AI-17 | A model reply cannot act: only a stored, published AgentVersion is executed; the compiler returns a spec for review and nothing else | Spec with unknown field or operator rejected |
| AI-18 | Publish needs a different Admin than the author and a successful dry run within 24 hours (FR-M7-34) | `publish.test.ts` |
| AI-19 | Prompts are files under `src/server/ai/prompts/` with a version constant (`evaluate-v1`, `compile-agent-v1`, `draft-criteria-v1`), saved on `AiEvaluation.promptVersion` and on the AgentVersion; the compile-agent prompt file carries three worked examples (the handover checker, the pending-leave chaser, and one request that must be partly refused because it asks for pay data) | Any result traces to exact prompt words |

### 6.7 Runtime protection and call log

| ID | Requirement | Acceptance criterion |
|---|---|---|
| AI-20 | `runTask` enforces: a daily budget (AiCallLog rows today fewer than `OrgPolicy.aiDailyCallCap`, default 200); a circuit breaker (5 failures in 60 seconds opens it for 60 seconds); a timeout (default 20 seconds, `AI_TIMEOUT_MS`); and one retry (two attempts) | Each limit tested with the mock |
| AI-21 | On final failure the task throws `AiUnavailable`, and pages catch it and offer the manual path (for example, writing criteria by hand, or pasting resume text) | UI shows the manual path |
| AI-22 | `AiCallLog` stores task, model, latency, token counts, whether the schema passed, and `sha256(JSON.stringify(input))`, never the input text | Log contains no document text |
| AI-23 | A banner tells users when AI is unavailable or capped | Banner appears when the breaker is open (Plan p.59 lists "banner") |

### 6.8 No model decides about a person

| ID | Requirement | Acceptance criterion |
|---|---|---|
| AI-24 | No model output changes a record. Agent proposals need a named person's accept or dismiss. Evidence status is derived by the core. Lists never order by AI output. No numeric score, ranking or hiring recommendation is produced or stored | Executor write-path test; schema has no score field |
| AI-25 | Safety properties, each enforced by a test (Plan p.48): reads bounded by catalog columns; writes bounded to AgentRun and AgentProposal; idempotent runs; human review; volume caps; kill switch (PAUSED agents skipped); no record text to compile-agent; sensitive fields unreachable | One test per property, named in Plan p.48 |

---

## 7. Token and cost optimization

Source for this section: the form screenshot "Pasted Graphic-42.png" (Token Optimization Tools and Methods), and the "Token Optimization" heading text in the Pages file, which reads "Strategies to reduce cost & latency: caching, summarization, context trimming, smaller models, batching, structured outputs." The form shows only tick boxes for this section. It contains no free-text description and no numbers. So every statement below about "where it applies" is a proposal by this PRD, marked "Proposed", and not something the team wrote on the form. The intended effect of every technique is the one the form states for the section: to cut tokens, latency or cost.

### 7.1 Techniques ticked on the form

| ID | Technique (as ticked) | In the Plan? | Where it applies (Proposed; the form is silent) | Intended effect |
|---|---|---|---|---|
| TOK-01 | Graphify, graph-based prompt compression | No. The Plan has no graph or compression step | The compile-agent prompt scaffolding (the catalog summary). Constraint: never applied to source text sent to `evaluate`, because the quote check compares quotes with the original text (FR-M10-05) | Fewer prompt tokens for the same task |
| TOK-02 | Anthropic Prompt Caching | No. The Plan's Anthropic adapter sends system and user text with no cache setting (Plan p.34) | The long, stable part of the compile-agent and evaluate system prompts (prompt files, catalog summary), only when the provider is `anthropic` | Lower cost and latency on repeated prefixes |
| TOK-03 | OpenAI Prompt Caching | No | The same stable prefix, only when the `http` provider points at an OpenAI endpoint | Same as TOK-02 |
| TOK-04 | Sliding-window / context trimming | Partly. The Plan sends the whole text for a one-page resume and uses top-8 chunks only when text exceeds about 6,000 characters (Plan p.29), with a 24,000-character cap per source (Plan p.32). It has no sliding window | The evaluate task's source text | Bounded input size |
| TOK-05 | Request batching | No for model calls. The Plan batches only the scheduler: 20 agents per tick, within 50 seconds (Plan p.41, p.59). That is not model batching | Candidate: bulk evaluation of several applications (not in the Plan) | Lower per-request overhead |

Constraint on TOK-01 to TOK-05 from the Plan, applying to all of them: a technique must not change the evidence rule (a quote must match the stored source text), the redaction rule (no identity in any request), or the deterministic executor (no model call on any critical path).

### 7.2 Techniques in the Plan that the form does not tick

| ID | Technique | Plan reference | Effect |
|---|---|---|---|
| TOK-06 | Structured outputs / JSON mode | Zod schemas on every reply; http provider requests a JSON response format (Plan p.32-34) | Short, parseable replies; fewer repair calls |
| TOK-07 | Cheap-model routing (per-task model) | Small model for draft-criteria, mid-size for the others; model set per task by environment variable (Plan p.31, p.34) | Smaller model where the task allows |
| TOK-08 | Model called once per agent, not per record | Compiler runs a few times per agent; executor has no model (Plan p.55) | Model cost does not scale with employee count |
| TOK-09 | Bounded repair loop | At most 3 compile calls per request (Plan p.41) | Caps retry spend |
| TOK-10 | Daily call cap, timeout, circuit breaker | Default cap 200 calls per day; 20-second timeout (Plan p.45) | Caps total spend |
| TOK-11 | Retrieval of top chunks only when text is long | Top 8 chunks of 800 characters with 100 overlap (Plan p.28-29) | Fewer input tokens for long documents |
| TOK-12 | Deterministic mock provider | Plan p.45 | No tokens spent in tests, CI and the demo |
| TOK-13 | Token counts logged per call | `AiCallLog.tokensIn` and `tokensOut` (Plan p.17, p.45) | Lets any technique's effect be measured |

### 7.3 Techniques unticked on the form that the section heading mentions

The heading text names summarization and smaller models. The form leaves "Rolling summary memory" unticked, and neither the form nor the Plan uses summarization of documents. "Smaller models" corresponds to TOK-07 and "structured outputs" to TOK-06, which the Plan has and the form does not tick. The other unticked options (Caveman, Codeburn, LLMLingua, LongLLMLingua, Gemini Context Caching, DeepSeek Context Caching, Semantic chunk dedup, KV-cache reuse, Speculative decoding) appear in neither source as used.

### 7.4 Gaps to close

| ID | Item | Status |
|---|---|---|
| TOK-14 | Intended effect numbers (tokens saved, latency or cost change) for TOK-01 to TOK-05 | TBD. No measurement exists in either source (OQ-04) |
| TOK-15 | Whether TOK-01 to TOK-05 are built, or only used during development with AI coding tools | TBD (OQ-04). The Plan's repository layout and tasks do not include them |
| TOK-16 | Update the Plan, or untick the form entries, so both agree | Recommended resolution in section 14.3, row C-11 |
| TOK-17 | The measurement path: the `AiCallLog` token columns are the only token record; any optimization must be compared on them, with the date | Requirement |

---

## 8. Models, retrieval, MCP, open-source tooling and orchestration

This section summarises what the submission form says was used and reconciles each item with the Plan's architecture. Screenshot names are in brackets. Form text that is cut off in the screenshots (the text boxes show two or three lines) is described only as far as it is visible.

### 8.1 LLMs and models (Form: Graphic 1-40)

Ticked: Claude, ChatGPT, Llama, Grok, Qwen (five models, "+15 /15"). Not ticked: Gemini, Kimi, DeepSeek, Mistral. The "how and why" box ("+5 /5") is visible only in part: ChatGPT for system architecture, requirement decomposition, prompt engineering, documentation, debugging and test-case generation; Claude for codebase analysis, multi-file implementation, refactoring, code review and identifying architectural issues; the rest is cut off.

Reconciliation: the visible text describes development use of the models, not runtime use inside Orqestra. The Plan's runtime is provider-agnostic (`mock`, `http`, `anthropic`, `ollama`) and names no model (Plan p.33-34). So the form's list of five and the Plan's runtime provider are not shown to be the same set. Runtime model names are TBD (OQ-03).

### 8.2 Local and on-device models (Form: Graphic 7-34)

Runtimes ticked: Ollama and llama.cpp. Local models ticked: Kimi (Moonshot) and Qwen 2 / 2.5. The hardware and quantisation box is empty. The Plan supports Ollama through the `http` provider at `http://localhost:11434/v1` and as the local-model option for privacy (Plan p.33-34, p.52). It does not mention llama.cpp, Kimi or Qwen. Kimi is unticked in the main LLM list but ticked as a local model; see row C-09.

### 8.3 Retrieval and RAG (Form: Graphic 1-40, 2-30)

Ticked (four, "+12 /12"): Contextual RAG, Graph RAG, Corrective RAG (CRAG), Query Rewriting / HyDE. Not ticked: Naive RAG, Vector Database, Variable / Semantic Chunking, Late Chunking, Knowledge Graph, Hybrid Search, Rerankers, Agentic RAG, Self-RAG. "RAG architecture details" is blank and scored "+0 /5".

Reconciliation: the Plan's retrieval is Postgres full-text search with the `simple` configuration over `DocumentChunk` (800 characters, 100 overlap, top 8), no embeddings, no vector database, and sends the whole text for a one-page resume (Plan p.28-29, p.18). None of the four ticked techniques appears in the Plan. See row C-04.

### 8.4 MCP (Form: Graphic 3-24, 4-26)

The box "We built and/or used MCP servers / clients in this build" is ticked ("+5 /20"). Servers built: empty. Servers used: no server named. Client / host: Claude Desktop. Transports ticked: Streamable HTTP, SSE (legacy), WebSocket; stdio not ticked. The "reuse, architecture and integration notes" box says a modular architecture was followed; that existing "Source ATS" functionality was reused and extended rather than rebuilding the platform from scratch; and that HR operations, attendance policies, leave management and agent workflows are separated into dedicated modules, with shared business logic centralised (the text is cut off after that). "Anything else about MCP" is empty.

Reconciliation: the Plan contains no MCP server, client or tool (the term does not appear in the 74 pages), and says the earlier codebase is no longer used (Plan p.1). The Source ATS statement conflicts with it. See rows C-01 and C-05.

### 8.5 Open-source tools (Form: Graphic 4-26, 5-28)

Visible items ("+8 /8"): Ollama (local LLMs for privacy-conscious, self-hosted inference); Qwen (explored for code generation, technical reasoning, local model experimentation); a line, with its first words cut off, saying a tool was used to build the application interface, server-side functionality and user workflows; Apache Cassandra (database for application data); Cassandra Node.js Driver; and a closing statement about custom orchestration for the deterministic HR agents instead of a third-party multi-agent framework.

Reconciliation: Cassandra conflicts with the Plan's PostgreSQL 16 with Prisma (row C-03). The Plan's actual dependencies (Next.js, Prisma, Auth.js, Zod, Tailwind, luxon, nodemailer, unpdf, mammoth, Vitest, Playwright, k6, Docker) are listed in section 10.1.

### 8.6 Agent frameworks, orchestration and workflow tools

The orchestration text (Form: Graphic 4-26, 5-28; "+7 /7") says custom orchestration was used for the HR agents rather than LangGraph, CrewAI or AutoGen, and that the system includes three specialised agents, the first being an Attendance Agent that identifies missing check-ins, late arrivals and incomplete attendance records (the other two are cut off).

Ticked elsewhere on the form:
- Agentic frameworks (Graphic 7-34, 8-32): CrewAI, Pydantic-AI, Agno.
- Workflow automation (Graphic 6-36): Apache Airflow, Dagster, LangGraph. Descriptions blank.
- Frontend AI builders (Graphic 6-36): Lovable, Cursor Composer / Agent, Claude Artifacts, ChatGPT Canvas, Framer AI. Description blank.
- AI development lifecycle (Graphic 8-32, 9-38): Cursor Rules plus PRD workflow, Claude Skills, AGENTS.md spec. Process notes blank.

Reconciliation: the Plan has a custom executor (`runAgentVersion`, `runDueAgents`) with no agent framework, scheduled by a cron route called every 5 minutes (Plan p.22, p.41-43, p.70). That matches the form's custom-orchestration sentence and contradicts the ticked frameworks and workflow tools (rows C-06 and C-07). The frontend builders and development-lifecycle items are development tooling and do not affect the product's runtime; the Plan says nothing about them (row C-13).

### 8.7 Fine-tuning, evaluation, guardrails and other form answers

| Form field | What the form says | Plan counterpart | Match |
|---|---|---|---|
| Fine-tuning (Graphic 5-28) | None performed; pre-trained LLMs used through API-compatible and local inference providers including Ollama | No fine-tuning; provider interface | Consistent |
| Evaluation (Graphic 5-28) | Human evaluation, automated testing, structured validation, regression testing | Compiler set, evidence evaluation, bias test, CI (Plan p.48-51) | Consistent; the Plan is more specific. No LLM-as-judge or RAGAS is claimed by either |
| Guardrails (Graphic 5-28) | Privacy-first, human-supervised; first item is PII protection and redaction (rest cut off) | Redaction, no identity fields, human-decides, catalog exclusions (Plan p.34-35, p.51) | Consistent |
| /docs module (Graphic 9-38) | "Yes, we will run the /docs module prompt and ship a live documentation page" | `/docs/model-card` only (Plan p.52) | Partial; see row C-12 |
| Anything else (Graphic 9-38) | Generative AI is separated from critical operations; attendance calculation, leave validation, approvals and "the three HR agents" run on deterministic rules and verified database records | Deterministic core (Plan p.8, p.31) | Consistent, except "three HR agents" (row C-02) |
| Deadline banner (Graphic 9-38) | Submission deadline 21 Nov 2026, 8:00 AM GMT+6, passed | Plan dated 8 Dec 2026 | See OQ-01 |

---

## 9. Non-functional requirements

### 9.1 Security

| ID | Requirement | Acceptance criterion | Plan ref |
|---|---|---|---|
| NFR-01 | Passwords hashed with bcryptjs at cost 12; sessions are signed JWTs of 12 hours | Config check | p.19 |
| NFR-02 | Invite, reset and portal tokens: random 32 bytes, only the SHA-256 hash stored; invite expiry 72 hours; portal link 7 days | Database holds hashes only | p.19, p.30 |
| NFR-03 | Sign-in throttle: five failures per email and per IP in 15 minutes | Sixth attempt locked | p.19 |
| NFR-04 | Cron routes accept only `Authorization: Bearer <CRON_SECRET>` | Request without it is refused | p.22 |
| NFR-05 | Upload allow-list of MIME and extension, 5 MB limit, honeypot, 5 applications per IP per hour | Tests in FR-M9-05 | p.28 |
| NFR-06 | SQL through Prisma or parameterised `$queryRaw`, never string-built | Code review and test | p.29 |
| NFR-07 | No secret or personal data in the repository or logs; `.env` ignored; demo passwords only on the demo database | Checklist item F | p.63, p.73 |
| NFR-08 | API keys hashed, scoped and shown once; webhooks HMAC-signed with a 5-minute replay window | FR-M18-02, -03 | p.23 |
| NFR-09 | Additive migrations only after first release; never edit an applied migration or rename a column in place | Review rule | p.8, p.64 |
| NFR-10 | Time stored in UTC and displayed in the organisation or user zone; work days computed only through `hr-policy.ts` | Unit tests | p.8 |

### 9.2 Privacy and data rights

| ID | Requirement | Plan ref |
|---|---|---|
| NFR-11 | Consent record with notice version before a candidate's application is stored; default retention 12 months, configurable | p.22 |
| NFR-12 | Export and anonymise routes; retention job; exit data under the same retention rule | p.22, p.27 |
| NFR-13 | No personal data in logs: log ids and hashes, never names, emails or document text | p.8 |
| NFR-14 | Sensitive fields (leave reason, offer amount, scorecard notes) never exposed to the agent catalog or the API's leave and employee routes; equal-opportunity answers are not stored | p.18, p.23 |
| NFR-15 | Data residency: for data that must stay in Bangladesh, deploy with Docker on a local host; database and storage in the customer's region | p.60 |

### 9.3 Audit log

| ID | Requirement | Plan ref |
|---|---|---|
| NFR-16 | Append-only Event stream with actor, verb, subject type and id, and meta; verbs in use are listed in Plan p.19 (`user.invited`, `attendance.checked_in`, `leave.requested`, `leave.decided`, `exit.opened`, `exit.task.updated`, `agent.compiled`, `agent.published`, `agent.run`, `agent.proposal.created`, `agent.proposal.decided`, `application.created`, `application.stage_changed`, `evaluation.created`, `evaluation.criterion.verified`, `consent.granted`, `consent.withdrawn`). The Plan also uses `exit.closed` and `briefing.sent` elsewhere | p.15, p.19, p.27, p.47 |
| NFR-17 | AgentRun, AiCallLog and immutable agent versions are retained as audit evidence | p.51 |

### 9.4 Accessibility and Bangla localisation

| ID | Requirement | Plan ref |
|---|---|---|
| NFR-18 | WCAG 2.1 AA target; keyboard only, visible focus, labelled controls; axe audit in CI on five pages | p.23, p.60 |
| NFR-19 | Statuses never conveyed by colour alone | p.44 |
| NFR-20 | Bangla for employee-facing pages first; Noto Sans Bengali; a language is added by adding a message file | p.23, p.60 |
| NFR-21 | Mobile-first check-in and leave; installable web app; server-rendered pages for low bandwidth; no client-side model | p.57 |
| NFR-22 | Full-text search uses the `simple` configuration because resumes mix English and Bangla and the English stemmer would damage Bangla | p.18 |

### 9.5 Performance and scalability

| ID | Requirement | Plan ref |
|---|---|---|
| NFR-23 | Check-in p95 under 500 ms; pages p95 under 1.5 s; errors under 0.5 percent; an agent run under 60 seconds | p.59 |
| NFR-24 | Executor reads with `take`, never a whole table; `maxPerRun` caps writes | p.59 |
| NFR-25 | Scheduler batches of 20 agents with a 50-second budget; `dedupeKey` makes repeats harmless | p.59 |
| NFR-26 | Indexes: `(employeeId, workDate)` unique; GIN full-text on chunks; partial index on open proposals by recipient | p.18, p.59 |

### 9.6 Deploy and CI

| ID | Requirement | Plan ref |
|---|---|---|
| NFR-27 | One-command deploy with Docker Compose (db, migrate, app, scheduler); `.env.example` with names and no values | p.70-71 |
| NFR-28 | Alternative: a managed host with a managed Postgres and the host's cron | p.60 |
| NFR-29 | `deploy/new-tenant.sh` creates a database, secrets and an app from a template for each new customer | p.59 |
| NFR-30 | GitHub Actions on every push: typecheck, test, mock compile eval, end-to-end, Docker build; `main` is protected | p.7, p.51, p.61 |
| NFR-31 | Definition of done: merged with passing CI; a test that fails without the change; no secret or personal data; documentation updated; model-touching work has its evaluation number with date or "not yet measured"; every mutation writes an Event and its role check has a test | p.63 |
| NFR-32 | Standards: REST with OpenAPI 3, HMAC webhooks, OpenID Connect, ISO 8601 and IANA time zones, iCalendar, installable web app. SCIM 2.0 is not claimed | p.60 |
| NFR-33 | Country packs (week, hours, leave types) as JSON data for Pakistan, Nepal, Sri Lanka and India, each reviewed by a local HR person before release | p.60. Not scheduled in the module list; see OQ-12 |

---

## 10. Architecture and data

### 10.1 Stack (Plan p.5-6)

The Plan says to use the current stable release of each and to pin exact versions in `package.json`; version numbers are not guaranteed.

| Layer | Choice | Why (from the Plan) |
|---|---|---|
| App framework | Next.js (App Router) with TypeScript, React | One codebase for pages, server actions and API routes; installable as a web app |
| Database | PostgreSQL 16 | Relational integrity, JSON columns, built-in full-text search |
| ORM and migrations | Prisma | Typed queries, additive migrations, easy seed scripts |
| Sign-in | Auth.js (NextAuth v5), credentials; Google or OIDC later | Sessions and OIDC without building them |
| Password hashing | bcryptjs | Pure JavaScript, no native build step |
| Validation | Zod | Same schema checks request bodies, model replies and the agent spec |
| Styling and UI | Tailwind CSS with a small component set | Fast, consistent, accessible defaults |
| Dates and zones | luxon | Time-zone maths for the Asia/Dhaka work week and owners abroad |
| Email | nodemailer over SMTP, console transport in development | Works with any provider |
| File storage | Local folder in development; S3-compatible storage via `@aws-sdk/client-s3` in production | One interface, any provider |
| PDF and DOCX text | unpdf; mammoth | No native dependency |
| Tests | Vitest; Playwright; `@axe-core/playwright` | One runner per layer |
| Load test | k6 | Scriptable, single binary |
| Packaging | Docker and Docker Compose (Node 22 Alpine image, Postgres 16) | The deploy unit |
| CI | GitHub Actions | Test, evaluate, build on every push |
| Model access | Provider interface: mock, http, anthropic, ollama | Section 6 |

The stack conflicts with the form on the database (row C-03).

### 10.2 Repository layout

The [three-workspace directory map](docs/access-architecture.md#project-structure) is the target for signed-in routes and server modules. The original plan layout below records the starting point; the role change does not require separate web or desktop apps.

```
orqestra/
  prisma/            schema.prisma, seed.ts, fixtures/resumes/
  src/
    app/             (auth)/sign-in, (app)/ signed-in pages, (public)/careers, portal, api/, docs/model-card
    lib/             pure code: agent-spec.ts, hr-policy.ts, evidence-normalise.ts, roles.ts
    server/          I/O: db, auth, guard, events; hr/, hiring/, ai/, agents/, evidence, chunks, bottlenecks, reports
    components/      shared UI
    messages/        en.json, bn.json
    content/         consent.en.md, consent.bn.md
  evals/             compile/cases.jsonl, evidence/, bias/, results/
  loadtest/          checkin.js
  deploy/            docker-compose.yml, backup.sh, new-tenant.sh
  docs/              deploy.md, scale.md, validation/
  e2e/               Playwright specs
  .github/workflows/ci.yml
```

Rule: pure code in `lib`, all I/O in `server`; every server function begins with `requireRole`; every change writes an Event; no model call on a critical path (Plan p.8).

### 10.3 Schema summary (Plan p.9-19)

| Group | Models | Notes |
|---|---|---|
| Organisation | Organisation, OrgPolicy, Holiday | One Organisation row; policy defaults in FR-M1-07; Holiday has a unique date and a name |
| People | User, Department, Employee | Employee links to User, Department and a manager (self-relation). Roles: OWNER, ADMIN, MANAGER, RECRUITER, EMPLOYEE |
| Time and leave | Attendance, LeaveType, LeaveRequest | Attendance unique on (employeeId, workDate); `late` Boolean is a schema addition from Plan p.40 |
| Exit | ExitCase, ExitTask | Task kinds HANDOVER, ACCESS, ASSET, KNOWLEDGE; successor and acceptance fields |
| Hiring | Job, Candidate, Application, Document, DocumentChunk, ConsentRecord, Scorecard, Interview, Offer, OfferApproval | Application unique on (jobId, candidateId); stages APPLIED to REJECTED; Job.criteria is JSON |
| Evidence | AiEvaluation | Criteria JSON with status, quote, source, verifier; no score column |
| Agents | AgentDefinition, AgentVersion, AgentRun, AgentProposal | AgentVersion unique on (agentId, number); proposal unique on (agentId, dedupeKey) |
| Platform | Event, AiCallLog, ApiKey, WebhookEndpoint, WebhookDelivery, LoginToken | LoginToken kinds INVITE, RESET, PORTAL |
| Raw SQL migration | GIN full-text index on DocumentChunk (`simple` config); partial index on open AgentProposal by recipient | Prisma cannot express these (Plan p.18) |

Rules from the Plan: one field per line and one enum value per line in the Prisma file; AgentVersion rows are never updated after `publishedAt`; sensitive fields (leave reason, offer amount, scorecard notes) are never exposed to the agent catalog (Plan p.9, p.18-19).

### 10.4 Key flows

#### Agent Compiler flow (Plan p.32, p.41-44)

```mermaid
flowchart LR
    A["Builder's request<br/>plain language"] --> B["AI service<br/>compile-agent task<br/>(the only model call)"]
    B --> C["Validator<br/>schema + catalog"]
    C -- "errors, up to 2 repairs" --> B
    C -- "valid" --> D["Dry run<br/>reads, writes no records"]
    D --> E["Second admin reviews<br/>author cannot approve"]
    E --> F["Published version<br/>immutable, versioned"]
    F --> G["Rules executor<br/>no model, idempotent"]
    G --> H["Proposals<br/>findings and tasks"]
    H --> I["Person decides<br/>accept or dismiss"]
```

Only the AI service step calls a model. Everything after validation is rules and named people. A failed compile saves nothing.

#### Candidate review flow (Plan p.28-29, p.34, p.44)

```mermaid
flowchart TD
    A["Application with consent<br/>resume uploaded"] --> B["Extract text, create chunks"]
    B --> C{"Consent withdrawn?"}
    C -- yes --> X["Evaluation refused"]
    C -- no --> D["Load job criteria and document text"]
    D --> E["Redact identity<br/>email, phone, links, name, personal lines"]
    E --> F["evaluate task<br/>quote + source per criterion"]
    F --> G{"Supported?"}
    G -- no --> M["MISSING"]
    G -- yes --> H{"Quote found in<br/>named source?"}
    H -- yes --> S["SELF_REPORTED"]
    H -- no --> N["NEEDS_VERIFICATION"]
    S --> R["Stored AiEvaluation<br/>no numeric score"]
    N --> R
    M --> R
    R --> V["Reviewer opens source passage<br/>then verifies"]
    V --> W["VERIFIED<br/>verifiedById, verifiedAt"]
    W --> K["Coverage: 4 of 6 sourced<br/>recruiter decides the stage"]
```

#### Other flows

1. Check-in: one indexed upsert, late flag set from policy, no model.
2. Leave: request, balance and overlap checks, manager decision, event, no model.
3. Exit: open case, template tasks, successor named and accepted, close with no open handover (or a reason).
4. Scheduled agents: cron route every 5 minutes runs due agents (max 20, 50-second budget); also performs the hourly briefing check and the daily retention check (Plan p.71).

---

## 11. Ethics and compliance

Legal points are mappings for the team and pilot employers to confirm with counsel; they are not legal advice (Plan p.48).

### 11.1 Principles and the control that enforces each (Plan p.51)

| Principle | Control | Evidence a judge can open |
|---|---|---|
| People decide | No model output changes a record; proposals need a named person's accept or dismiss | Executor write-path test |
| Judge the work, not the person | Redaction and no identity fields in any model request | Contract test |
| Show the basis | Evidence status and quote per criterion; no score; list pages never order by AI | Candidate page; stored schema has no score field |
| Minimise | Agent catalog excludes sensitive fields; retention and anonymisation jobs | Catalog test; settings page |
| Be contestable | Candidates can export or delete; dismissal reasons stored | Export route; proposals table |
| Be auditable | Append-only Event stream, AgentRun, AiCallLog, immutable agent versions | Audit page |

### 11.2 Compliance mapping (Plan p.52)

| Source | What it asks | How the product meets it | Status |
|---|---|---|---|
| Bangladesh Personal Data Protection Ordinance 2025 (gazetted November 2025; amended February 2026) | Lawful basis, data-subject rights, extra care for sensitive data such as health, religion and financial status, custodian duties | Consent records with notice version, export and anonymise routes, field minimisation, hosting in the deployer's chosen region | Mapped; counsel review before a pilot signs |
| EU GDPR | Purpose limitation, access, erasure, rules on solely automated decisions | Same controls; no automated decision | Mapped |
| EU AI Act | Recruitment and worker management are listed high-risk uses: human oversight, logging, transparency, data governance | Human-decides rule, logs, model card, evidence view, bias test | Mapped for a future EU customer |
| Bangladesh Labour Act | Leave, hours and notice rules | Policy and leave types are configuration; no rule is hard-coded to legal content | Employer confirms |

The ordinance is new and public commentary on it is mixed, so the compliance page carries a "last reviewed" date and the model card a version (Plan p.52).

### 11.3 Safeguards and risks (Plan p.52-53)

| Safeguard | Detail |
|---|---|
| Employee transparency | A person sees every proposal that concerns them, with the rule that produced it |
| No performance use | Attendance and leave data serve operations; the catalog has no performance source |
| Exit data | Deleted or anonymised under the retention rule after a case closes |
| Protected-term guard | Criteria with age, gender, religion, marital, nationality or photo are refused (a guard, not a legal filter) |
| Hiring and NRB | Screens never use whether someone is or was abroad as a signal; the bias test includes a pair where only the country of the last employer changes (Plan p.58) |

| Risk | Mitigation | Residual |
|---|---|---|
| Model quotes text that is not in the document | Verbatim check; status shown | Low, visible |
| Reviewers over-trust a polished summary | Coverage first, no ranking, source must be opened to verify | Medium; measured in the pilot |
| A manager writes a discriminating rule | Sensitive fields absent from the catalog; second person approves | Low |
| Surveillance creep from attendance data | Purpose statement; employee visibility; no performance source | Medium; governance, not code |
| Hosted model sees personal data | Redaction; local-model option; provider terms to be confirmed per provider | Medium until the provider is chosen |
| Redaction misses an identity clue | Stress test measures the gap | Medium; stated in the model card |

---

## 12. Business model

Only as stated in the Plan (p.53-57). Prices are "proposed, to test in pilots". Every market figure in the Plan is sourced and every projection is labelled an assumption.

### 12.1 Customer and market

Bangladesh has several million micro, small and medium enterprises; published counts differ (about 7.16 million in a September 2026 study; about 7.8 million employing 21 million people in the draft National SME Policy 2025). The Plan does not size the market from the headline figure, because most are one-person or family businesses that will not buy HR software.

| Segment | Priority |
|---|---|
| Software, agencies, BPO (20 to 200) | First |
| Private universities and training firms | Second |
| NGOs and projects | Second |
| Diaspora-run offshore teams | Pilot |
| Garment and manufacturing | Later; not served in year one |

### 12.2 Competitors (prices as published; to be confirmed with each vendor before a slide quotes them)

| Product | Type | Published price signal | Gap versus Orqestra |
|---|---|---|---|
| AccordHRM | Local, payroll-led | About ৳80 to 100 per employee per month, per a third-party review | No hiring pipeline; closed |
| PiHR | Local HRM and payroll | Plan from $20 for 1 to 25 employees, per a listing site | Closed; no agent builder |
| WebHR | Cloud | About $2 per employee per month for payroll | Hosted only |
| Shomvob | Local, jobs plus HRM | No public list; a newspaper reported Tk 800 to 1,200 per employee for payroll | Quote-led; no self-host |
| Zoho People | Global | $1.5 to $4.5 per user per month across tiers, per Capterra | Not Bangladesh-configured; thin hiring |
| BambooHR | Global | From about $10 per user per month | US payroll; costly locally |
| Keka | Global (India) | From about $20 per user per month on one review site | Priced above local reach |

Orqestra does not try to out-payroll local competitors in year one. Payroll export to a local vendor is a partnership task, not a claim.

### 12.3 Model: open core plus managed service

| Plan | For | Price (proposed) | Includes |
|---|---|---|---|
| Community | Anyone who can run Docker | Free, self-hosted | Everything in Tier 1 and Tier 2 |
| Managed Team | 10 to 100 employees | ৳3,500 per month including 25 employees, ৳70 per extra employee | Hosting in region, backups, updates, email support, 5 custom agents |
| Managed Growth | 100 to 300 employees | ৳60 per employee per month, minimum ৳9,000 | Unlimited agents, sign-in with the firm's identity provider, priority support |
| Assisted setup | Any | One-time ৳15,000 to 40,000 | Data import, policy set-up, staff training |
| Partner | Consultants, NRB-linked firms | 20 percent revenue share | Resell and support under their name |

Licence: open source, "AGPL-3.0 keeps hosted copies open; confirm with the team" (OQ-10).

Unit-economics assumptions to replace with real bills: hosting about ৳2,500 to 3,500 per month; model budget ৳300 to 600; about ৳120 per dollar.

| Case | Revenue per month | Estimated cost per month | Gross margin |
|---|---|---|---|
| Managed Team, 40 employees | ৳3,500 + 15 × ৳70 = ৳4,550 | ৳3,000 to 4,000 | 12 to 34 percent |
| Managed Growth, 150 employees | 150 × ৳60 = ৳9,000 | ৳4,000 to 5,500 | 39 to 56 percent |

The Plan calls the small plan thin and names two levers (many small organisations on one shared database server with separate databases, and paid assisted setup). If neither works in the pilots, raise the Team base fee; do not drop backups.

### 12.4 Go-to-market and validation

1. Three pilots first (weeks 1 to 6 of the build): free assisted setup in exchange for baseline and follow-up measurements and permission to publish a short case study.
2. Founder-led sales through university alumni networks, developer communities and HR groups.
3. Agent templates as marketing: five free ready agents (late-arrival note, pending-leave chaser, handover checker, offer-approval chase, slow-stage alert). Only the first three have a defined spec in the Plan; the last two are listed there by name only.
4. Partnerships with payroll vendors for export; later a bank or mobile-money provider.
5. Bangla and English content on how small firms can meet the new data law.

Pilot design: three firms from the letters of intent; two weeks of baseline; four weeks live with assisted setup and one 20-minute weekly check-in; an exit interview and the KPI export; every number published, misses included, in `docs/validation/pilot-results.md`.

Honesty rule: until interviews, letters and measurements exist the pitch says "planned", never "validated" (Plan p.56).

### 12.5 NRB collaboration (Plan p.58-59)

| Path | NRB role | What Orqestra provides | Build | Measure |
|---|---|---|---|---|
| Offshore teams | Founder abroad, team in Dhaka | Weekly briefing in the owner's time zone; leave approval from a phone; two-country holiday calendar | `User.timeZone`, `sendWeeklyBriefing()`, Holiday table with a country column if two countries are needed | Pilot firms with an owner abroad; briefing open rate |
| Remote hiring | NRB and Bangladeshi professionals hired remotely | `workMode` on jobs, time-zone overlap note, offers in the employer's currency | Job fields; currency on Offer | Time to hire for remote roles |
| Partners | NRB-run consultancies, incubators, diaspora networks | Partner plan with revenue share; co-branded pilot programme | Partner referral code, partner role | Partners signed; referred pilots |

Cautions: remittance is a macro fact, not a customer claim; the product moves no money and has no payment feature in year one. The Plan asks for five organisations to be listed and sent the pilot offer, and says this path scores only if at least one conversation or letter exists by the submission date; otherwise say so and keep it as a plan.

---

## 13. Delivery plan

### 13.1 Team and Day 0 (Plan p.61)

Four builders: Lead (architecture, guard and events, executor, review), Backend (schema, server modules, cron, deploy), Frontend (layout, pages, accessibility, Studio screens), AI and Evals (providers, prompts, compiler, evidence, evaluation sets, bias test). A fifth track, Business, runs in parallel from day 1. Names are TBD. With fewer people, extend the days in proportion and use the cut lines.

Day 0 checklist: deadline date in the README and track choice; repository with protected main and required CI; licence; model access (API key with a spending limit, or Ollama with a local model); an SMTP account (or the console transport); roles assigned; a pilot list of five candidate firms and five NRB-linked organisations; a decision on how the 30 evaluation resumes are produced.

### 13.2 Demo slice: 14 working days (Tier 1) (Plan p.62)

| Days | Lead | Backend | Frontend | AI and Evals | Exit check |
|---|---|---|---|---|---|
| 1 to 2 | Repo, CI, guard, events, env skeleton | Prisma schema, first migration, seed | App shell, sign-in, `/setup`, design tokens | Provider interface, mock, schemas, redaction | `npm test` green; owner can sign in |
| 3 to 4 | `hr-policy.ts` with tests | Employees, attendance, late column | Employees, attendance pages | Prompt files, mock fixtures, eval runner skeleton | Check-in works for 40 seeded employees |
| 5 to 6 | Agent spec, catalog, validator | Leave and exit modules | Leave and exit pages | `compileAgent` with repair loop, `runTask` runtime | Handover agent compiles with the mock |
| 7 to 9 | Executor, dry run, publish rule, scheduler | Proposals, cron route, hiring lite (M9), built-ins | Studio, review, inbox screens | Real provider adapter; draft-criteria | Browser flow: describe, dry run, second admin publishes, proposals appear |
| 10 to 11 | Review of safety tests | Application intake, consent, resume text | Candidate page with evidence statuses | `evaluate`, quote check, verify action; compile and evidence evaluation sets | Evidence page shows "4 of 6 sourced" |
| 12 | Load test script and run | Health route, backup script | Model card page, accessibility fixes | Bias test and results, published | Bias table |
| 13 | Docker Compose, deploy doc | Deploy on a clean machine with a second person | Demo polish | Final evaluation runs with dates | Deploy doc followed once |
| 14 | Rehearsal, README with measured numbers | Rehearsal | Rehearsal | Rehearsal | Demo runs twice without edits |

Business track in the same 14 days: interviews and outreach in week 1; baseline forms and letters of intent requested by day 5; pricing page and one-page leave-behind by day 12; numbers and quotes into the pitch by day 13.

### 13.3 Full build: weeks 3 to 6 (Tier 2) and milestones (Plan p.62-63)

| Week | Modules | Notes |
|---|---|---|
| 3 | M13 careers page; M14 pipeline with scorecards and interviews | Public form needs honeypot and rate limit before launch |
| 4 | M15 offers; M16 candidate portal; M17 data rights and retention | Test the anonymise path on a copy of the demo data |
| 5 | M18 API, keys and webhooks; M19 impact page and bottleneck rules; M21 CSV import | Publish the OpenAPI file |
| 6 | M20 Bangla and accessibility audit; M22 OIDC and `.ics`; hardening; pilot go-live; load test rerun | Freeze features at the start of day 4; the rest is fixes |

Milestones (derived from the Exit check column and the weekly notes above): M-A day 2, owner can sign in with tests green; M-B day 4, check-in works for 40 seeded employees; M-C day 6, handover agent compiles with the mock; M-D day 9, browser flow complete; M-E day 11, evidence page; M-F day 12, bias table and load test; M-G day 13, deploy doc followed once; M-H day 14, demo twice without edits; M-I end of week 6, Tier 2 complete and pilot go-live.

Critical path (Plan p.63): schema, then guard and events, then HR modules, then the catalog, executor and Studio, then the demo; in parallel the AI interface and mock (day 2), compiler, and evaluate feeding the evidence page; hiring lite feeds the evidence page; seed data feeds every demo and every eval. The mock provider on day 2 and the handover-scenario seed on days 1 to 2 are the two hidden dependencies.

### 13.4 Cut lines (Plan p.63-64)

Never cut: sign-in, roles, guard, events (M1); attendance and leave (M3, M4); exit handover scenario (M5); compiler, dry run, review rule, executor tests (M6, M7); evidence status and quote check (M10); bias test and model card (M11); deploy doc followed once (M12); interviews and the pilot-letter attempt.

Cut first, in this order: (1) stage drag and drop, use a dropdown; (2) `.ics` feed and OpenAPI file; (3) Bangla strings beyond leave and attendance; (4) weekly briefing email, show the same numbers on a page; (5) chunks and search, send whole documents; (6) built-in late-arrival agent, keep the pending-leave chaser; (7) accessibility CI, keep a manual check.

### 13.5 Risks in the build (Plan p.64-65)

| Risk | Likelihood | Response |
|---|---|---|
| Real provider returns invalid specs too often | Medium | Smaller catalog summary, three worked examples, repair loop; keep the mock for the demo |
| Time per module is underestimated | High | Re-estimate after day 4; apply the cut lines early |
| Prisma migration trouble late | Low | One schema from day 1; additive changes only |
| Demo depends on the network | Medium | Mock provider offline; recorded fallback |
| Executor query is slow | Low | Indexes; load test on day 12 |
| Pilot firms do not sign | Medium | Say "planned"; show interview evidence; do not invent letters |
| Team members unavailable | High | Named backup per module; small, tested functions |

### 13.6 Demo script outline (Plan p.65-68)

Seven minutes: four of story and proof, three of live demo. The sixth criterion is assumed to reward a clear pitch and working demo (assumption A-01).

| Time | Beat | Earns |
|---|---|---|
| 0:00 to 0:40 | Problem: a recreated sheet and chat group | Impact |
| 0:40 to 1:20 | Who and how big: MSME range, two interview quotes | Business |
| 1:20 to 2:00 | Idea: architecture diagram | Innovation |
| 2:00 to 3:30 | Demo A: type the handover request; plain-words spec; dry run lists the 2 open handovers; second admin approves; run; proposals in the inbox | Innovation, Technical |
| 3:30 to 4:30 | Demo B: candidate page "4 of 6 evidence sourced"; open a quote; show the amber NEEDS_VERIFICATION state | Technical, Ethical AI |
| 4:30 to 5:20 | Proof it is safe: bias table and model card | Ethical AI |
| 5:20 to 6:10 | Business: pricing, pilot letters, interview count, local price band (only if true) | Business |
| 6:10 to 6:40 | Scale and NRB: load-test number, one-command deploy, owner-abroad briefing | Scalability, NRB |
| 6:40 to 7:00 | Close | All |

Quoted numbers in the Plan's script are placeholders for measured results; if a number does not exist by the day, cut the line or say "planned". Preparation: run `npm run seed:demo` the morning of the demo; use the mock provider for the live compile if the network is unreliable and say so; keep a screen recording of a real-provider run; pre-create two Admin accounts in two browser profiles; the seed inserts one stored NEEDS_VERIFICATION evaluation fixture; keep dry-run, evidence, bias table and model card in separate tabs; rehearse twice, the second time by someone who has not seen the demo. One-page leave-behind: the idea, architecture diagram, six measured numbers (compiler valid-spec rate, evidence quote precision, bias pass rate, load-test p95, pilot count, interview count), repository and deploy link, contact; every number carries its date.

---

## 14. Open Questions, Assumptions and Conflicts between sources

### 14.1 Assumptions

| ID | Assumption | Effect if wrong | Source |
|---|---|---|---|
| A-01 | The sixth judging criterion, cut off in the pasted rubric, rewards a clear pitch and working demo | Only the demo script (13.6) changes | Plan p.2, p.65 |
| A-02 | "NRB" means Non-Resident Bangladeshi | Only the NRB section (12.5) changes | Plan p.2, p.74 |
| A-03 | Where this PRD and the Plan differ, the Plan is the build specification, because it is the complete design (schema, code, tests); the form is a description of what the team reports | Rows in 14.3 need the team's decision | This PRD |
| A-04 | The form's text boxes are only partly visible in the screenshots; unseen text is treated as unknown | A hidden sentence could resolve a conflict | Form screenshots |

### 14.2 Open questions

| ID | Question | Why it matters |
|---|---|---|
| OQ-01 | Which deadline governs? The form banner says 21 Nov 2026 8:00 AM GMT+6 had passed; the Plan is dated 8 Dec 2026 | Decides demo slice or full build (4.2) |
| OQ-02 | What is the sixth judging criterion and its target? | The 80 of 90 map (2.3) has no target for it |
| OQ-03 | Which runtime models are used per task (compile, evaluate, criteria)? The Plan names none; the form lists development models | AI-01, AI-02, cost model |
| OQ-04 | Are the five ticked token-optimization techniques built into the product, or used only during development? What was measured? | Section 7; no numbers exist |
| OQ-05 | What is the "leave-balance warning" built-in (Plan p.3)? No later section specifies it | M8 scope (C-08) |
| OQ-06 | What are the stage-age rule thresholds per stage? | M19 findings, weekly briefing, KPI 6 |
| OQ-07 | What hardware will the load test use, and what are the results? | NFR-23 evidence |
| OQ-08 | How long is the grace period before anonymisation after withdrawal? The Plan says "short" | FR-M17-04 |
| OQ-09 | How does the correction request work? Listed under M17, specified nowhere | FR-M17-05 |
| OQ-10 | Which open-source licence? The Plan suggests AGPL-3.0 and says to confirm | Business model |
| OQ-11 | Do any interview counts, pilot letters, NRB conversations or baselines exist yet? The Plan says none are assumed | Claims in the pitch |
| OQ-12 | Are country packs (Pakistan, Nepal, Sri Lanka, India) in scope for any tier? They are not in M1 to M22 | NFR-33 |
| OQ-13 | Does counsel review of the data-protection mapping happen before pilots sign? "Planned" in the Plan | Compliance status |
| OQ-14 | What do "requisitions" in M15 involve? | M15 scope |
| OQ-15 | Which database is real: PostgreSQL (Plan) or Cassandra (form)? | C-03; whole data layer |
| OQ-16 | What MCP servers were built or used, if any? The form names a client but no server | C-05 |
| OQ-17 | What are the three specialised agents on the form (only the first is visible)? | C-02 |
| OQ-18 | What is the RAG architecture, given the blank detail field? | C-04 |
| OQ-19 | Should the exit-task update rights of Manager be "no" (matrix) or "yes" (section 6.5)? | P-06 |
| OQ-20 | Hosting details for the Plan's "region" claims: which region, which provider? | NFR-15 |

### 14.3 Conflicts between sources

Cross-source rows (C) compare the Plan with the form. Internal rows (P) are inconsistencies inside the Plan. The recommended resolution is a recommendation only; the team decides.

| ID | Topic | Plan's version | Form's version | Recommended resolution |
|---|---|---|---|---|
| C-01 | Existing codebase | The earlier code (a hiring system with attendance, leave and three rule-based agents) is no longer used, so everything is built from scratch (p.1) | MCP notes: existing "Source ATS" functionality was reused and extended rather than rebuilding from scratch (Graphic 4-26) | Build to the Plan. The team confirms which statement is true of the submitted build, and corrects the other. If reuse is real, M2 to M5 and M9 estimates are too high; if not, the form's note should be corrected |
| C-02 | Number and identity of built-in agents | Two published spec agents (late-arrival note, pending leave chaser) plus the weekly briefing as a code job (p.47); M8 row names a leave-balance warning (p.3); seed publishes two (p.72) | "Three specialized agents"; first is an Attendance Agent identifying missing check-ins, late arrivals and incomplete records; the others are not visible (Graphic 4-26, 9-38) | Map the form's three to the Plan's three only after the team confirms names. "Missing check-in or check-out" is not an agent in the Plan; the catalog already allows `checkOutAt is_null` on attendance, so a spec is possible without schema change, but it is not a requirement until decided |
| C-03 | Database | PostgreSQL 16 with Prisma, and Postgres full-text search (p.5-6, p.18) | Apache Cassandra with the Cassandra Node.js driver (Graphic 5-28) | Build to the Plan. The Plan's design needs relational integrity, unique keys and a GIN index, which Cassandra does not provide in the same form. The team confirms, and corrects the form if Postgres is real |
| C-04 | Retrieval | Postgres full-text search only; no vector database, no embeddings; whole text for a one-page resume, top 8 chunks only above about 6,000 characters (p.5, p.28-29) | Contextual RAG, Graph RAG, Corrective RAG, Query Rewriting / HyDE ticked; Vector Database unticked; RAG detail blank (Graphic 1-40, 2-30) | Keep the Plan's retrieval. List the four techniques as "not in the build" unless the team adds them with a design and a test. Fill or leave blank the RAG detail field accordingly |
| C-05 | MCP | No MCP server, client or tool anywhere in the 74 pages | MCP "built and/or used" is ticked; client Claude Desktop; transports Streamable HTTP, SSE, WebSocket; no server named (Graphic 3-24, 4-26) | No MCP requirement in this PRD. If MCP is real, the team supplies server names, tools and transport so a requirement can be written (OQ-16) |
| C-06 | Agent frameworks | Custom executor; no agent framework (p.41-43) | Text says custom orchestration instead of LangGraph, CrewAI or AutoGen, yet CrewAI, Pydantic-AI and Agno are ticked (Graphic 4-26, 7-34, 8-32) | Build to the Plan and the form's own text. The ticked frameworks contradict the form's sentence and the Plan; untick them or explain their use (for example, exploration only) |
| C-07 | Workflow and scheduling | Cron route called every 5 minutes; a curl scheduler container in Compose; no workflow engine (p.22, p.70-71) | Apache Airflow, Dagster and LangGraph ticked; descriptions blank (Graphic 6-36) | Build to the Plan. Same resolution as C-06 |
| C-08 | Built-in list (inside the Plan, and against the form) | M8 row: "late-arrival reminder, leave-balance warning, weekly briefing, as published specs" (p.3); section 8.14: late-arrival note, pending leave chaser, and a weekly briefing that is a code job and not a spec (p.47); seed: two built-in agents (p.72) | Three agents (see C-02) | Use section 8.14 (it is the detailed one): two specs plus one code job. Correct the M8 row. Decide on the leave-balance warning (OQ-05) |
| C-09 | Models and local runtimes | Provider-agnostic: mock, http, anthropic, ollama; no model names; Ollama local option (p.33-34) | Claude, ChatGPT, Llama, Grok, Qwen ticked; Kimi unticked in the main list but ticked as a local model; runtimes Ollama and llama.cpp (Graphic 1-40, 7-34) | Treat the form's list as development use. Record runtime models per task as TBD (OQ-03). If llama.cpp is used at runtime, it must expose an OpenAI-compatible endpoint to work with the `http` provider; verify before claiming |
| C-10 | Status of AI controls and evaluation | Evaluation sets, bias test and model card are to be built and run in M11; the Plan says results are published with dates and unmeasured items say "not yet measured" (p.48-52, p.63) | Evaluation and guardrails are described in the present tense ("We follow...") (Graphic 5-28) | Keep the PRD's wording: controls are requirements until tests pass. Do not state a measured number anywhere until a results file exists |
| C-11 | Token optimization | Structured outputs, per-task model sizing, caps, bounded repair, top-8 chunks, mock provider; no prompt caching, no graph compression, no sliding window, no model request batching (section 7.2) | Graphify, Anthropic Prompt Caching, OpenAI Prompt Caching, sliding-window trimming and request batching ticked; structured outputs and cheap-model routing not ticked (Graphic-42) | Section 7 records both lists. The team either adds TOK-01 to TOK-05 to the build with a measurement (TOK-14), or marks them dev-only. Also tick structured outputs and model routing if the form is still editable |
| C-12 | Documentation page | `/docs/model-card` only (p.52) | A live `/docs` module "pitch deck, technical whitepaper and system dashboard" is committed to (Graphic 9-38) | Treat `/docs` as an extension of the model-card route. Its contents are TBD; the Plan's required content is the model card, results, and compliance page |
| C-13 | Development tooling | Not covered | Lovable, Cursor, Claude Artifacts, ChatGPT Canvas, Framer AI, Cursor Rules plus PRD, Claude Skills, AGENTS.md (Graphic 6-36, 8-32) | No product requirement. If AGENTS.md or Cursor rules are part of the repository, add them to the layout in 10.2 |
| P-01 | `AI_PROVIDER` values | `mock`, `http`, `ollama` in the env snippet (p.22) | n/a | Use the four values `mock`, `http`, `anthropic`, `ollama` (p.34, p.68) |
| P-02 | Retention route | `/api/cron/retention` runs daily (p.22) | n/a | One cron URL does it (Appendix C, p.71); the retention route is the same function for manual runs |
| P-03 | Holiday country column | Section 10.6 mentions an optional country column for two countries (p.58) | n/a | The schema (p.9) has no such column; add it only when a pilot needs two countries (additive migration) |
| P-04 | Attendance `late` column | Not in the schema block (p.10); added in section 8.6 (p.40) | n/a | Include `late` in the initial schema |
| P-05 | Provider files | Repository layout lists `mock`, `http`, `ollama` (p.7) | n/a | Add `anthropic.ts` if Claude is chosen (p.34) |
| P-06 | Manager and exit tasks | Matrix: Manager may view own reports' exit cases but not update tasks (p.20); section 6.5: Manager or Admin assigns a successor (p.26) | n/a | Allow Manager to assign a successor only, or change the matrix (OQ-19) |
| P-07 | Requisitions | Listed in M15 (p.4); no function in section 7.5 | n/a | Defer; see OQ-14 |

---

## 15. Appendix: source traceability

### 15.1 PRD section to Plan pages and form screenshots

| PRD section | Plan page range | Form screenshot |
|---|---|---|
| 1 Overview | p.1, p.31-32, p.53 | none |
| 2.1 to 2.3 Goals, metrics, 80/90 map | p.1-2, p.49-50, p.56-57, p.59 | none |
| 2.4 Not built | p.5 | none |
| 3 Users and roles | p.9, p.20, p.30 | none |
| 4 Scope and tiers | p.2-5, p.61-64 | Graphic 9-38 (deadline) |
| 5.1 M1 | p.19-22, p.8-9 | none |
| 5.2 to 5.5 M2 to M5 | p.23-27 | none |
| 5.7 M7 | p.37-47 | none |
| 5.8 M8 | p.47, p.72 | Graphic 4-26 (three agents, C-02) |
| 5.9 to 5.10 M9, M10 | p.27-29, p.32-36, p.44 | none |
| 5.11 M11 | p.48-53 | Graphic 5-28 (evaluation), 9-38 (/docs) |
| 5.12 M12 | p.59-60, p.70-73 | none |
| 5.13 to 5.22 M13 to M22 | p.22-23, p.28-30, p.56-57, p.60 | none |
| 6 AI and agent | p.31-48 | Graphic 5-28 (guardrails) |
| 7 Token and cost | p.28-29, p.32, p.34, p.41, p.45, p.55 | Graphic-42; Pages file heading text |
| 8.1 LLMs | p.33-34 | Graphic 1-40 |
| 8.2 Local models | p.33-34, p.52 | Graphic 7-34 |
| 8.3 Retrieval | p.5, p.18, p.28-29 | Graphic 1-40, 2-30 |
| 8.4 MCP | none (absent) | Graphic 3-24, 4-26 |
| 8.5 Open source | p.5-6 | Graphic 4-26, 5-28 |
| 8.6 Frameworks, workflow, builders, AI-DLC | p.22, p.41-43, p.70-71 | Graphic 4-26, 5-28, 6-36, 7-34, 8-32, 9-38 |
| 8.7 Other form answers | p.48-52 | Graphic 5-28, 9-38 |
| 9 Non-functional | p.8, p.18-23, p.28-30, p.44, p.57-60, p.63, p.70-71 | none |
| 10 Architecture and data | p.5-19, p.32, p.34, p.41-44, p.71 | none |
| 11 Ethics and compliance | p.48, p.51-53, p.58 | Graphic 5-28 |
| 12 Business model | p.53-60 | none |
| 13 Delivery plan | p.61-68 | none |
| 14 Open questions and conflicts | p.1-2, p.74, whole document | all ten screenshots |
| Appendices (env, Docker, seed, commands, checklist, glossary) used in 5, 9, 10 | p.68-74 | none |

### 15.2 Form screenshots, as read

| File in the Pages archive (Data folder) | Content read |
|---|---|
| Pasted Graphic 1-40.png | LLMs / Models used; how and why; Retrieval and RAG; start of RAG detail |
| Pasted Graphic 2-30.png | Retrieval and RAG; RAG architecture details (blank) |
| Pasted Graphic 3-24.png | MCP usage; servers built (blank); start of servers used |
| Pasted Graphic 4-26.png | MCP clients and transports; reuse notes; start of open source and agent frameworks |
| Pasted Graphic 5-28.png | Open source (Cassandra lines); agent frameworks; fine-tuning; evaluation; guardrails |
| Pasted Graphic 6-36.png | Frontend AI builders; workflow automation |
| Pasted Graphic 7-34.png | Local / on-device LLMs; agentic frameworks (start) |
| Pasted Graphic 8-32.png | Agentic frameworks; AI-DLC |
| Pasted Graphic 9-38.png | AI-DLC notes; /docs module; anything else about AI usage; deadline banner |
| Pasted Graphic-42.png | Token optimization tools and methods |

The Pages file also holds an index of small preview variants of these images (not read separately) and a text heading, "Token Optimization", with the subtitle quoted in section 7. Where a text box in a screenshot was cut off, only the visible words were used.
