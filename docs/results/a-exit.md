# A-7 Exit workspace (M5)

## Files
- `src/lib/exit-rules.ts` pure rules: template, visibility, accept/complete/assign permissions, close check, 5-working-day warning
- `src/server/hr/exit-core.ts` operations over an injected `ExitStore`
- `src/server/hr/exit.ts` database store + exported functions: `openExitCase`, `listExitCases`, `getExitCase`, `assignSuccessor`, `acceptSuccessor`, `setTaskState`, `closeExitCase`, `listLeaverCandidates`
- Pages: `src/app/(app)/exit/page.tsx`, `[id]/page.tsx`, `new/page.tsx`, `actions.ts`
- Components: `src/components/exit/{Chips,OpenCaseForm,TaskRow,CloseCase}.tsx`
- Tests: `src/lib/exit-rules.test.ts`, `src/server/hr/exit-core.test.ts`, `src/server/hr/exit.integration.test.ts` (skipped without TEST_DATABASE_URL)

## PRD rows
- FR-M5-01 open case, ON_NOTICE, template tasks, `exit.opened`
- FR-M5-02 assign successor (Admin, or Manager of the person's tree); the successor sees the task in their own `/exit` list
- FR-M5-03 accept by the named successor only; the departing person cannot be successor
- FR-M5-04 owner or Admin completes; progress bar; warning banner within 5 working days (weekend and holidays from policy)
- FR-M5-05 close: all done, or only handovers open plus a reason; EXITED + endDate + `active = false`; `exit.closed`. Exit is the only code path that sets EXITED
- FR-M5-06 `/exit` with state filter, `/exit/[id]`, employee sees only tasks that name them
- FR-M5-07 retention job: not part of this task

## Not verified
Pages were not rendered (no dev server run). The integration test was not run (no database).
