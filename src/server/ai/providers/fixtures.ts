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
