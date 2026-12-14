# Orqestra: three-role access architecture

This is the product access architecture. The application and database now use the three account roles below. Route groups shown under Project structure are a target directory map; some implemented routes still sit directly under `(app)`.

## Roles and workspaces

**Super Admin → Admin (HR) → Employee.** Each higher role inherits the permissions of the role below it. Inheritance does not remove record ownership checks from personal actions: a Super Admin can check in for themselves, but cannot impersonate another employee’s check-in. An authorized attendance correction is a separate, audited action.

| Capability | Employee | Admin (HR) | Super Admin |
| --- | --- | --- | --- |
| View, act on, and complete assigned tasks or proposals | Own only | Own; manage HR task assignments | All, with actor recorded |
| Check in and out, view attendance, request leave | Own only | Own; monitor organisation-wide attendance and decide leave | All HR capabilities |
| View offboarding and complete assigned handover work | Own case or assigned tasks | Manage HR offboarding | All HR capabilities |
| Manage employee records, departments, HR policy and holidays | No | Yes | Yes |
| Create, edit, publish and close jobs; manage candidates and hiring stages | No | Yes | Yes |
| Provision company identities and assign roles | No | Request Employee provisioning after confirming a hire; manage Employee HR records | Issue Employee and HR Admin accounts; manage role assignments and protect the last active Super Admin |
| Create, edit, test, publish, disable and monitor agents | No | No | Yes; retain independent approval where required |
| Manage database settings, backups, restores, exports and retention | No | No | Yes, through audited and validated operations |
| Add, rotate/edit or revoke credentials and integration settings | No | No | Yes; secret values are write-only in the UI |
| Manage platform settings and view the system audit log | No | No | Yes |

Manager and recruiter remain job functions or employee record attributes, not login roles. Candidates are external: public job/application pages and narrowly scoped candidate links do not confer any internal role.

Once a company exists, `/` offers three entrances: `/super-admin` for Super Admin, `/admin` for HR Admin, and `/employee` for Employee. Each checks the provisioned account role after verifying the password or SSO identity. An entrance never changes a role or grants permissions. Super Admins and HR Admins continue to `/dashboard`; employees continue to `/portal`. `/sign-in` remains available as a shared fallback, including for existing activation links. Before company setup, the entrances lead to `/setup`.

## First company setup

On a local development installation, open `/setup` on loopback and enter the URL of an existing local PostgreSQL database. Setup checks the target, applies migrations without resetting it, and saves the chosen connection in the server storage directory with owner-only file permissions. Existing companies cannot switch databases from this wizard. On a hosted installation, configure `DATABASE_URL` and deployment secrets on the server and apply migrations before using setup over HTTPS. Entering an AI service URL automatically lists available model IDs if the service exposes its models endpoint; manual entry is available. API keys remain on the server and are sent only to the matching provider endpoint.

The sidebar footer has a direct Log out action below the account name and job title. Opening `/sign-in` while already signed in offers both Continue to workspace and Log out.

## Company account provisioning

1. **Employee:** HR confirms the candidate is hired, not merely shortlisted, and opens an onboarding request linked to the hiring record. A Super Admin approves it and issues the Employee’s unique company email and account. Repeating approval does not create a second account.
2. **Admin (HR):** A Super Admin explicitly creates the HR Admin account and assigns its company email; this does not go through candidate hiring. The invite recipient cannot choose or elevate their role.
3. **First sign-in:** A Super Admin provisions the company identity through the configured company mail/identity provider (or confirms an existing mailbox). Creating an Orqestra user alone does not create a mailbox. Send the company address and a short-lived, single-use activation link to the verified onboarding contact, so a new hire need not access an unopened mailbox. Do not send a reusable password. For app-managed passwords, `/set-password` consumes the hashed invite token atomically; for company SSO, the provider handles credential setup and Orqestra matches the verified company address to the provisioned account. No sign-in before activation; no SSO auto-provisioning.
4. **After activation:** Employees use `/employee` and HR Admins use `/admin` with their company identity. Record pending, sent, activated, failed and revoked states. Show delivery failure and allow an authorized resend that invalidates the prior link. Revocation or offboarding disables sign-in and invalidates active sessions. Never show passwords or activation links in diagnostic logs.

## Web logbook

`/logbook` is a signed-in, **Super Admin-only** web page in the Platform section. Enforce the same server-side permission on its event query as on its page. Keep it separate from `/audit`: the logbook answers **what failed and where**; the audit trail answers **who did what**.

- The separate `/logbook/accounts` directory searches by employee name, company email, or job designation and shows role and credential status, with a link to account management and password reset. Passwords and hashes are never shown.
- Record structured events for onboarding/provisioning, invite delivery, activation, authentication, and failures in agent jobs, integrations, or database operations. Store timestamp, subsystem, event code, severity, outcome, correlation/reference ID and an internal actor or target ID only when needed.
- Show newest entries first, with filters for date, severity and subsystem, and lookup by reference ID. Error screens show a safe reference ID that can be copied into the logbook; they do not reveal implementation details.
- Allowlist fields before storage. Never collect passwords, invitation or reset links, tokens, cookies, API keys, database connection strings, raw request bodies, or candidate/employee sensitive information. Use bounded retention and pagination; viewing or exporting diagnostic data must not bypass access controls. Logbook failures must not block the application workflow being diagnosed.

## Project structure

Keep one web/Tauri app, one identity system, and one server-side policy. Route groups separate workspaces without changing the existing public URLs. The names in parentheses below are proposed Next.js folders, not new URL prefixes. Existing implementation can move by feature after permission tests are in place.

```text
src/
  app/
    (auth)/                     super-admin, admin, employee, sign-in, set-password
    (public)/                   careers and candidate-only routes
    (app)/                      shared authenticated shell
      (employee)/portal/        /portal, /portal/attendance, /portal/leave, /portal/tasks
      (hr)/                     /dashboard, /employees, /attendance, /leave/team, /exit, /hiring
        departments/            /departments; HR can create, edit and manage departments
      (super-admin)/            /agents, /audit, /settings/data, /settings/credentials
        logbook/                /logbook; private operational troubleshooting
        settings/database/      /settings/database; operational controls, not an arbitrary SQL console
    api/                        public, user-session and service endpoints with separate guards
  components/                   shared UI plus employee, HR and platform feature components
  lib/roles.ts                  role hierarchy, capabilities and navigation policy
  server/
    auth.ts, guard.ts           resolve active accounts and enforce permissions server-side
    hr/, hiring/                HR operations, reusable by both admin tiers
    agents/, ai/                agent lifecycle and provider adapters
    platform/                   company-account provisioning, credentials, database operations, logbook
prisma/                         schema, role migration and seeds
e2e/                            tests for each real role and their access boundaries
```

- `/portal` is the Employee landing page. Show only personal attendance, leave, assigned tasks and relevant handover work. Route personal links here from shared navigation; do not load organisation-wide metrics for Employee.
- `/dashboard` is the HR landing page for **both** admin tiers. Super Admin also sees a separate Platform section for agents, database operations, the logbook and audit. Use the same HR pages and actions for both roles, not a duplicate Super Admin copy. Agent scheduling/publication, database backup/restore and provider credential CRUD remain outside this rollout; the database page exposes connection health, data export and retention.
- Split mixed settings by capability: HR may update workforce policy and holidays; only Super Admin may update identity, integrations, credentials or database settings. Keep existing URLs or add redirects for moved functionality. If an old link points to a resource an Employee may access, provide a scoped portal equivalent.
- Keep A/B/C code ownership from the task plan: A owns shared access, portal and platform controls; B owns agent and provider workflows; C owns hiring and public candidate workflows. Every owner uses the shared policy.

## Enforcement and rollout

1. Define the three application roles: `SUPER_ADMIN`, `ADMIN`, `EMPLOYEE`. Migrate `OWNER` → `SUPER_ADMIN`; keep `ADMIN` as HR; move legacy `MANAGER` and `RECRUITER` → `EMPLOYEE` by default. Review any HR promotions explicitly before rollout; never infer them from a job title. Verify that an active Super Admin exists before retiring the old role model. Invalidate stale sessions at cutover, and apply the same role policy to password sign-in and SSO.
2. Enforce a named capability in every page loader, server action and API handler. Check resource scope on the server with the caller’s identity. Filter navigation from the same policy, but never rely on hidden links or route groups to enforce access. Machine jobs use separate service credentials, not a human admin role.
3. Restrict platform secrets to server-side storage with encryption or a secret manager. Return only metadata and a masked identifier. Rotation/revocation and destructive database operations require recent authentication, explicit confirmation and audit events. Do not log secret material or expose raw database credentials, SQL or shell execution through the UI.
4. Add browser and API tests for all three roles. A Super Admin can do every HR action; an HR Admin can publish a job, create a department and view team attendance but cannot manage agents, credentials, database operations or privileged roles; an Employee can check in and act on their own tasks but cannot access HR routes or another employee’s data. Include signed-out, stale-session and direct-route cases. Verify writes and migration on a throwaway database before enabling this in a live workspace.
