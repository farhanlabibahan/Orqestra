# Department lifecycle

- HR Admin and Super Admin can create and rename active departments at `/departments`.
- The create form appears first. Rename is a per-row disclosure, not an always-open form.
- Departments cannot be deleted through the app. The database migration also rejects direct row deletion; take backups and use a controlled maintenance procedure for exceptional database administration.
- Only Super Admin can merge departments. Choose the source and destination, review the consequences, type the exact source name, and acknowledge the review before confirming.
- A merger moves employee department assignments and job department labels to the destination. The source remains as a historical department with its destination and merge timestamp; no employee, job, attendance, leave or account records are deleted.
- Merged departments are excluded from new assignments and job selectors. Their names remain reserved to avoid confusing historical records with new departments.
- Source and destination names and state are checked again in the transaction. A failed check must leave every record unchanged. The merger and its audit event commit together.
- Live or paused agents scoped to the source department block the merger until their scope is reviewed. Published agent versions are never rewritten silently. Coordinate agent publication and department reorganizations; concurrent publication is not covered by department row locks.
- Renaming an active department also synchronizes its job labels so subsequent mergers do not miss those jobs.
- Super Admin's accent is dark blue (`#103F55` for actions), not red. HR Admin and Employee retain the existing aqua accent. Semantic errors remain red.

## Rollout

Deploy the additive migration `20261214020000_department_mergers` before serving code that reads merger fields. It does not reset the database. The development verification harness creates its own throwaway database and applies migrations there; it must not repoint or migrate an existing office database without explicit authorization.
