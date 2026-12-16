// Compile fixtures for the mock provider and the prompt's worked examples (Plan 8.12).
// They are also the first three cases of the compile evaluation set. Every spec
// here must pass AgentSpecSchema and validateAgainstCatalog (fixtures.test.ts).
import type { AgentSpec } from "@/lib/agent-spec";
import type { CompileOut } from "../schemas";

export const HANDOVER_SPEC: AgentSpec = {
  version: 1,
  name: "Handover checker",
  job: "Flags handover tasks with no accepted successor when the last working day is close.",
  source: "exit_task",
  trigger: { kind: "schedule", frequency: "weekdays", at: "09:00" },
  conditions: [
    { field: "kind", op: "eq", value: "HANDOVER" },
    { field: "state", op: "eq", value: "OPEN" },
    { field: "successorAcceptedAt", op: "is_null" },
    { field: "lastWorkingDay", op: "due_within_working_days", value: 5 },
  ],
  output: {
    kind: "task_proposal",
    title: "Handover not accepted: {{employee.name}}",
    body: "The handover \"{{task.title}}\" has no accepted successor and {{employee.name}} leaves within 5 working days. Name a successor.",
    severity: "attention",
    recipient: { role: "MANAGER" },
  },
  limits: { maxPerRun: 20, maxRemindersPerDay: 20 },
};

export const LATE_SPEC: AgentSpec = {
  version: 1,
  name: "Late arrival note",
  job: "Notes who checked in late today so a manager can follow up kindly.",
  source: "attendance",
  trigger: { kind: "schedule", frequency: "weekdays", at: "11:00" },
  conditions: [
    { field: "late", op: "eq", value: true },
    { field: "workDate", op: "is_today" },
  ],
  output: {
    kind: "finding",
    title: "Late arrival: {{employee.name}}",
    body: "{{employee.name}} checked in after the grace time today.",
    severity: "info",
    recipient: { role: "MANAGER" },
  },
  limits: { maxPerRun: 50, maxRemindersPerDay: 50 },
};

export const LEAVE_CHASER_SPEC: AgentSpec = {
  version: 1,
  name: "Pending leave chaser",
  job: "Reminds managers about leave requests that have waited more than two days.",
  source: "leave_request",
  trigger: { kind: "schedule", frequency: "weekdays", at: "10:00" },
  conditions: [
    { field: "state", op: "eq", value: "PENDING" },
    { field: "createdAt", op: "older_than_days", value: 2 },
  ],
  output: {
    kind: "finding",
    title: "Leave request waiting: {{employee.name}}",
    body: "{{employee.name}} asked for {{leave.days}} day(s) of leave more than 2 days ago and nobody has decided yet.",
    severity: "attention",
    recipient: { role: "MANAGER" },
  },
  limits: { maxPerRun: 50, maxRemindersPerDay: 50 },
};

// Issue #24: further mock-only specs so the offline demo answers common requests.
// They are not prompt examples; they also pass AgentSpecSchema and validateAgainstCatalog.
const spec = (s: Omit<AgentSpec, "version">): AgentSpec => ({ version: 1, ...s });

export const ABSENCE_SPEC = spec({
  name: "Absence today",
  job: "Reports who is away on approved leave starting today so the manager can plan cover.",
  source: "leave_request",
  trigger: { kind: "schedule", frequency: "weekdays", at: "09:30" },
  conditions: [{ field: "state", op: "eq", value: "APPROVED" }, { field: "startDate", op: "is_today" }],
  output: { kind: "finding", title: "Away today: {{employee.name}}", body: "{{employee.name}} is on approved leave for {{leave.days}} day(s) from today.", severity: "info", recipient: { role: "MANAGER" } },
  limits: { maxPerRun: 50, maxRemindersPerDay: 50 },
});

export const UPCOMING_LEAVE_SPEC = spec({
  name: "Upcoming leave",
  job: "Tells managers about approved leave that starts within the next three working days.",
  source: "leave_request",
  trigger: { kind: "schedule", frequency: "weekdays", at: "10:00" },
  conditions: [{ field: "state", op: "eq", value: "APPROVED" }, { field: "startDate", op: "due_within_working_days", value: 3 }],
  output: { kind: "reminder", title: "Leave coming up: {{employee.name}}", body: "{{employee.name}} starts {{leave.days}} day(s) of approved leave within 3 working days.", severity: "info", recipient: { role: "MANAGER" } },
  limits: { maxPerRun: 50, maxRemindersPerDay: 50 },
});

export const MISSED_CHECKOUT_SPEC = spec({
  name: "Missed check-out",
  job: "Reminds people who checked in on an earlier day but never checked out.",
  source: "attendance",
  trigger: { kind: "schedule", frequency: "weekdays", at: "09:00" },
  conditions: [{ field: "checkInAt", op: "not_null" }, { field: "checkOutAt", op: "is_null" }, { field: "workDate", op: "older_than_days", value: 0 }],
  output: { kind: "reminder", title: "Check-out missing: {{employee.name}}", body: "{{employee.name}} checked in but did not check out on an earlier day. Please correct the record.", severity: "info", recipient: { userField: "employee.userId" } },
  limits: { maxPerRun: 50, maxRemindersPerDay: 50 },
});

export const OVERDUE_EXIT_TASK_SPEC = spec({
  name: "Overdue exit tasks",
  job: "Flags open exit tasks that are past their due date.",
  source: "exit_task",
  trigger: { kind: "schedule", frequency: "weekdays", at: "09:00" },
  conditions: [{ field: "state", op: "eq", value: "OPEN" }, { field: "dueOn", op: "older_than_days", value: 0 }],
  output: { kind: "task_proposal", title: "Exit task overdue: {{task.title}}", body: "The exit task \"{{task.title}}\" for {{employee.name}} is past its due date.", severity: "attention", recipient: { role: "MANAGER" } },
  limits: { maxPerRun: 20, maxRemindersPerDay: 20 },
});

export const STALE_APPLICATION_SPEC = spec({
  name: "Stuck applications",
  job: "Flags applications that have stayed in an early hiring stage for more than a week.",
  source: "application",
  trigger: { kind: "schedule", frequency: "weekdays", at: "10:00" },
  conditions: [{ field: "stage", op: "in", value: ["APPLIED", "SCREEN"] }, { field: "stageChangedAt", op: "older_than_days", value: 7 }],
  output: { kind: "finding", title: "Application waiting: {{job.title}}", body: "An application for {{job.title}} has been in {{application.stage}} for more than 7 days.", severity: "attention", recipient: { role: "ADMIN" } },
  limits: { maxPerRun: 20, maxRemindersPerDay: 20 },
});

export const MOCK_ONLY_SPECS = [ABSENCE_SPEC, UPCOMING_LEAVE_SPEC, MISSED_CHECKOUT_SPEC, OVERDUE_EXIT_TASK_SPEC, STALE_APPLICATION_SPEC];

export type CompileExample = { request: string; output: CompileOut };

/** The three worked examples in the compile-agent prompt (AI-19). */
export const COMPILE_EXAMPLES: CompileExample[] = [
  {
    request: "Tell the manager when someone who is leaving soon still has a handover nobody has accepted.",
    output: {
      spec: HANDOVER_SPEC,
      assumptions: ["Soon means within 5 working days of the last working day.", "Checked every weekday at 09:00."],
      unsupported: [],
    },
  },
  {
    request: "Remind managers every morning about leave requests that are still pending after two days.",
    output: {
      spec: LEAVE_CHASER_SPEC,
      assumptions: ["Two days means created more than 2 days ago.", "Checked every weekday at 10:00."],
      unsupported: [],
    },
  },
  {
    // Partly refused: the allowed part is built, the pay part is listed as unsupported.
    request: "Every morning tell managers who arrived late and also show what each person is paid.",
    output: {
      spec: LATE_SPEC,
      assumptions: ["Arrived late means the late flag stored at check-in.", "Checked every weekday at 11:00."],
      unsupported: ["Pay data is not available to agents, so it is left out."],
    },
  },
];
