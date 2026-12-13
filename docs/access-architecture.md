# Orqestra: three-role access architecture

This is the target product architecture. It supersedes the original five-role model in the build plan. The current branch still has legacy role identifiers and guards; this document does not describe those as migrated.

## Roles and workspaces

**Super Admin → Admin (HR) → Employee.** Each higher role inherits the permissions of the role below it. Inheritance does not remove record ownership checks from personal actions: a Super Admin can check in for themselves, but cannot impersonate another employee’s check-in. An authorized attendance correction is a separate, audited action.

| Capability | Employee | Admin (HR) | Super Admin |
| --- | --- | --- | --- |
| View, act on, and complete assigned tasks or proposals | Own only | Own; manage HR task assignments | All, with actor recorded |
| Check in and out, view attendance, request leave | Own only | Own; monitor organisation-wide attendance and decide leave | All HR capabilities |
| View offboarding and complete assigned handover work | Own case or assigned tasks | Manage HR offboarding | All HR capabilities |
| Manage employee records, departments, HR policy and holidays | No | Yes | Yes |
| Create, edit, publish and close jobs; manage candidates and hiring stages | No | Yes | Yes |
| Manage accounts and roles | No | Invite and manage Employee accounts only | Manage all accounts and role assignments; protect the last active Super Admin |
| Create, edit, test, publish, disable and monitor agents | No | No | Yes; retain independent approval where required |
| Manage database settings, backups, restores, exports and retention | No | No | Yes, through audited and validated operations |
| Add, rotate/edit or revoke credentials and integration settings | No | No | Yes; secret values are write-only in the UI |
| Manage platform settings and view the system audit log | No | No | Yes |

Manager and recruiter remain job functions or employee record attributes, not login roles. Candidates are external: public job/application pages and narrowly scoped candidate links do not confer any internal role.

## Project structure

Keep one web/Tauri app, one identity system, and one server-side policy. Route groups separate workspaces without changing the existing public URLs. The names in parentheses below are proposed Next.js folders, not new URL prefixes. Existing implementation can move by feature after permission tests are in place.

```text
src/
  app/
    (auth)/                     sign-in, set-password
    (public)/                   careers and candidate-only routes
    (app)/                      shared authenticated shell
      (employee)/portal/        /portal, /portal/attendance, /portal/leave, /portal/tasks
      (hr)/                     /dashboard, /employees, /attendance, /leave/team, /exit, /hiring
        departments/            /departments; HR can create, edit and manage departments
      (super-admin)/            /agents, /audit, /settings/data, /settings/credentials
        settings/database/      /settings/database; operational controls, not an arbitrary SQL console
    api/                        public, user-session and service endpoints with separate guards
  components/                   shared UI plus employee, HR and platform feature components
  lib/roles.ts                  role hierarchy, capabilities and navigation policy
  server/
    auth.ts, guard.ts           resolve active accounts and enforce permissions server-side
    hr/, hiring/                HR operations, reusable by both admin tiers
    agents/, ai/                agent lifecycle and provider adapters
    platform/                   privileged accounts, credentials and database operations
prisma/                         schema, role migration and seeds
e2e/                            tests for each real role and their access boundaries
```

- `/portal` is the Employee landing page. Show only personal attendance, leave, assigned tasks and relevant handover work. Route personal links here from shared navigation; do not load organisation-wide metrics for Employee.
- `/dashboard` is the HR landing page for **both** admin tiers. Super Admin also sees a separate Platform section for agents, database, credentials and audit. Use the same HR pages and actions for both roles, not a duplicate Super Admin copy.
- Split mixed settings by capability: HR may update workforce policy and holidays; only Super Admin may update identity, integrations, credentials or database settings. Keep existing URLs or add redirects for moved functionality. If an old link points to a resource an Employee may access, provide a scoped portal equivalent.
- Keep A/B/C code ownership from the task plan: A owns shared access, portal and platform controls; B owns agent and provider workflows; C owns hiring and public candidate workflows. Every owner uses the shared policy.

## Enforcement and rollout

1. Define the three application roles: `SUPER_ADMIN`, `ADMIN`, `EMPLOYEE`. Migrate `OWNER` → `SUPER_ADMIN`; keep `ADMIN` as HR; move legacy `MANAGER` and `RECRUITER` → `EMPLOYEE` by default. Review any HR promotions explicitly before rollout; never infer them from a job title. Verify that an active Super Admin exists before retiring the old role model. Invalidate stale sessions at cutover, and apply the same role policy to password sign-in and SSO.
2. Enforce a named capability in every page loader, server action and API handler. Check resource scope on the server with the caller’s identity. Filter navigation from the same policy, but never rely on hidden links or route groups to enforce access. Machine jobs use separate service credentials, not a human admin role.
3. Restrict platform secrets to server-side storage with encryption or a secret manager. Return only metadata and a masked identifier. Rotation/revocation and destructive database operations require recent authentication, explicit confirmation and audit events. Do not log secret material or expose raw database credentials, SQL or shell execution through the UI.
4. Add browser and API tests for all three roles. A Super Admin can do every HR action; an HR Admin can publish a job, create a department and view team attendance but cannot manage agents, credentials, database operations or privileged roles; an Employee can check in and act on their own tasks but cannot access HR routes or another employee’s data. Include signed-out, stale-session and direct-route cases. Verify writes and migration on a throwaway database before enabling this in a live workspace.
