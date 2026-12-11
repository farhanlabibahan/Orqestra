import { describe, expect, it } from "vitest";
import { AgentSpecSchema, OPS, SOURCES } from "@/lib/agent-spec";

const base = () => ({
  version: 1 as const,
  name: "Late arrival note",
  job: "Notes who checked in late today.",
  source: "attendance",
  trigger: { kind: "schedule", frequency: "weekdays", at: "11:00" },
  conditions: [
    { field: "late", op: "eq", value: true },
    { field: "workDate", op: "is_today" },
  ],
  output: {
    kind: "finding",
    title: "Late arrival",
    body: "{{employee.name}} checked in late today.",
    severity: "info",
    recipient: { role: "MANAGER" },
  },
  limits: { maxPerRun: 50, maxRemindersPerDay: 50 },
});

const ok = (s: unknown) => AgentSpecSchema.safeParse(s).success;

describe("AgentSpecSchema", () => {
  it("accepts a valid spec", () => {
    expect(ok(base())).toBe(true);
  });
  it("lists the four catalog sources and exactly 12 operators", () => {
    expect([...SOURCES]).toEqual(["attendance", "leave_request", "exit_task", "application"]);
    expect(OPS).toHaveLength(12);
  });
  it("rejects a fifth source", () => {
    expect(ok({ ...base(), source: "candidate_personal_data" })).toBe(false);
  });
  it("rejects a thirteenth operator", () => {
    const s = base();
    s.conditions[0] = { field: "late", op: "sql_like", value: "%" } as never;
    expect(ok(s)).toBe(false);
  });
  it("rejects a seventh condition", () => {
    const s = base();
    s.conditions = Array.from({ length: 7 }, () => ({ field: "late", op: "eq", value: true }));
    expect(ok(s)).toBe(false);
  });
  it("rejects a weekly schedule without a weekday and accepts it with one", () => {
    const s = base();
    s.trigger = { kind: "schedule", frequency: "weekly", at: "09:00" } as never;
    expect(ok(s)).toBe(false);
    s.trigger = { kind: "schedule", frequency: "weekly", at: "09:00", weekday: 0 } as never;
    expect(ok(s)).toBe(true);
  });
  it("rejects bad times and weekdays", () => {
    const s = base();
    s.trigger = { kind: "schedule", frequency: "daily", at: "25:00" } as never;
    expect(ok(s)).toBe(false);
    s.trigger = { kind: "schedule", frequency: "weekly", at: "09:00", weekday: 7 } as never;
    expect(ok(s)).toBe(false);
  });
  it("accepts a manual trigger", () => {
    expect(ok({ ...base(), trigger: { kind: "manual" } })).toBe(true);
  });
  it("rejects limits outside 1 to 100", () => {
    expect(ok({ ...base(), limits: { maxPerRun: 0, maxRemindersPerDay: 5 } })).toBe(false);
    expect(ok({ ...base(), limits: { maxPerRun: 5, maxRemindersPerDay: 101 } })).toBe(false);
    expect(ok({ ...base(), limits: { maxPerRun: 1, maxRemindersPerDay: 100 } })).toBe(true);
  });
  it("enforces title and body lengths", () => {
    const s = base();
    expect(ok({ ...s, output: { ...s.output, title: "ab" } })).toBe(false);
    expect(ok({ ...s, output: { ...s.output, title: "x".repeat(121) } })).toBe(false);
    expect(ok({ ...s, output: { ...s.output, body: "x".repeat(501) } })).toBe(false);
  });
  it("rejects unknown keys (closed spec)", () => {
    expect(ok({ ...base(), sql: "select 1" })).toBe(false);
  });
  it("rejects links and outside addresses in free text", () => {
    const s = base();
    expect(ok({ ...s, output: { ...s.output, body: "See https://evil.example now" } })).toBe(false);
    expect(ok({ ...s, output: { ...s.output, body: "Mail boss@gmail.com please" } })).toBe(false);
    expect(ok({ ...s, job: "Send to www.example.com every day" })).toBe(false);
  });
  it("accepts role and userField recipients, rejects others", () => {
    const s = base();
    expect(ok({ ...s, output: { ...s.output, recipient: { role: "OWNER" } } })).toBe(true);
    expect(ok({ ...s, output: { ...s.output, recipient: { userField: "employee.userId" } } })).toBe(true);
    expect(ok({ ...s, output: { ...s.output, recipient: { role: "RECRUITER" } } })).toBe(false);
    expect(ok({ ...s, output: { ...s.output, recipient: { email: "a@b.co" } } })).toBe(false);
  });
});
