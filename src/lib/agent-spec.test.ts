import { describe, expect, it } from "vitest";
import { AgentSpecSchema, SOURCES } from "@/lib/agent-spec";

const valid = {
  version: 1,
  name: "Handover checker",
  job: "Flag exit handovers with no accepted successor near the last day.",
  source: "exit_task",
  trigger: { kind: "schedule", frequency: "weekdays", at: "09:00" },
  conditions: [
    { field: "kind", op: "eq", value: "HANDOVER" },
    { field: "state", op: "eq", value: "OPEN" },
    { field: "successorAcceptedAt", op: "is_null" },
  ],
  output: {
    kind: "task_proposal",
    title: "Handover due for {{employee.name}}",
    body: "Name a successor for {{task.title}}.",
    severity: "attention",
    recipient: { role: "MANAGER" },
  },
  limits: { maxPerRun: 20, maxRemindersPerDay: 50 },
};

describe("AgentSpecSchema", () => {
  it("accepts a well-formed spec", () => {
    expect(AgentSpecSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects a source outside the closed list", () => {
    const bad = { ...valid, source: "candidate_personal_data" };
    expect(AgentSpecSchema.safeParse(bad).success).toBe(false);
  });

  it("rejects more than six conditions", () => {
    const seven = Array.from({ length: 7 }, () => ({ field: "kind", op: "eq", value: "ACCESS" }));
    expect(AgentSpecSchema.safeParse({ ...valid, conditions: seven }).success).toBe(false);
  });

  it("rejects an operator outside the closed list", () => {
    const bad = { ...valid, conditions: [{ field: "kind", op: "sql_like", value: "%" }] };
    expect(AgentSpecSchema.safeParse(bad).success).toBe(false);
  });

  it("lists the four catalog sources", () => {
    expect([...SOURCES]).toEqual(["attendance", "leave_request", "exit_task", "application"]);
  });
});
