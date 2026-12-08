import { describe, expect, it } from "vitest";
import { AgentSpecSchema, SOURCES, type AgentSpec } from "@/lib/agent-spec";
import { CATALOG, catalogSummary, checkSpec, displayTokens, validateAgainstCatalog } from "./catalog";

// FR-M7-09: names that must never be reachable through the catalog.
const SENSITIVE_SEGMENTS = [
  "reason",
  "decisionnote",
  "note",
  "notes",
  "amount",
  "salary",
  "ratings",
  "recommendation",
  "email",
  "phone",
  "password",
  "passwordhash",
  "token",
  "tokenhash",
  "summary",
  "strengths",
  "concerns",
  "questions",
  "candidate",
];

const segments = (s: string) => s.toLowerCase().split(/[.\s_]+/);

describe("catalog exclusion (FR-M7-09)", () => {
  it("has no sensitive field name, column, display token or recipient field", () => {
    const names: string[] = [];
    for (const src of Object.values(CATALOG)) {
      for (const [k, f] of Object.entries(src.fields)) names.push(k, f.column, f.display ?? "");
      names.push(...src.recipientFields);
    }
    for (const n of names) {
      for (const seg of segments(n)) expect(SENSITIVE_SEGMENTS, `"${n}" contains "${seg}"`).not.toContain(seg);
    }
  });

  it("application source has no employee path and no candidate personal fields (FR-M7-11)", () => {
    expect(CATALOG.application.employeePath).toBeUndefined();
    expect(Object.keys(CATALOG.application.fields).sort()).toEqual(["job.title", "stage", "stageChangedAt"]);
    expect(CATALOG.application.recipientFields).toEqual([]);
  });

  it("the summary never mentions a sensitive model or column name", () => {
    const text = JSON.stringify(catalogSummary());
    for (const word of ["decisionNote", "passwordHash", "tokenHash", "amount", "ratings", "scorecard", "candidate"]) {
      expect(text.toLowerCase()).not.toContain(word.toLowerCase());
    }
  });

  it("the summary carries no database column paths (FR-M7-08)", () => {
    const text = JSON.stringify(catalogSummary());
    const columns = Object.values(CATALOG)
      .flatMap((s) => Object.entries(s.fields).map(([k, f]) => ({ k, f })))
      .filter(({ k, f }) => f.column.includes(".") && f.column !== k && f.column !== f.display) // real paths only
      .map(({ f }) => f.column);
    expect(columns.length).toBeGreaterThan(0);
    for (const c of columns) expect(text).not.toContain(`"${c}"`);
    expect(text).not.toContain('"column"');
  });

  it("covers exactly the four sources", () => {
    expect(Object.keys(CATALOG)).toEqual([...SOURCES]);
    expect(Object.keys(catalogSummary().sources)).toEqual([...SOURCES]);
  });

  it("summary lists type, ops and enum values for fields and tokens for messages", () => {
    const s = catalogSummary().sources.exit_task as { fields: Record<string, { type: string; ops: string[]; values?: string[] }>; displayTokens: string[] };
    expect(s.fields.kind).toMatchObject({ type: "enum", ops: ["eq", "in"], values: ["HANDOVER", "ACCESS", "ASSET", "KNOWLEDGE"] });
    expect(s.displayTokens).toEqual(expect.arrayContaining(["employee.name", "task.title"]));
  });
});

const spec = (over: Record<string, unknown> = {}): AgentSpec =>
  AgentSpecSchema.parse({
    version: 1,
    name: "Test agent",
    job: "Tests the catalog validator.",
    source: "exit_task",
    trigger: { kind: "schedule", frequency: "weekdays", at: "09:00" },
    conditions: [{ field: "kind", op: "eq", value: "HANDOVER" }],
    // Tokens below are exit_task tokens; other sources get a neutral message unless the test sets one.
    output:
      over.source && over.source !== "exit_task" && !over.output
        ? { kind: "finding", title: "Title here", body: "Body here", severity: "info", recipient: { role: "ADMIN" } }
        : {
            kind: "task_proposal",
            title: "Handover: {{employee.name}}",
            body: "Task {{task.title}} is open.",
            severity: "attention",
            recipient: { role: "MANAGER" },
          },
    limits: { maxPerRun: 20, maxRemindersPerDay: 20 },
    ...over,
  });

const cond = (field: string, op: string, value?: unknown) =>
  spec({ conditions: [value === undefined ? { field, op } : { field, op, value }] });

describe("validateAgainstCatalog (FR-M7-13), one test per check", () => {
  it("accepts a valid spec", () => {
    expect(validateAgainstCatalog(spec())).toEqual([]);
  });

  it("field must exist for the source", () => {
    const e = validateAgainstCatalog(cond("late", "eq", true));
    expect(e).toHaveLength(1);
    expect(e[0]).toMatch(/"late" is not a field of exit_task/);
  });

  it("a candidate field cannot be named on an application", () => {
    const s = spec({ source: "application", conditions: [{ field: "candidate.email", op: "eq", value: "someone" }] });
    expect(validateAgainstCatalog(s)[0]).toMatch(/not a field of application/);
  });

  it("display-only fields cannot be used in conditions", () => {
    expect(validateAgainstCatalog(cond("title", "eq", "x"))[0]).toMatch(/not a field/);
  });

  it("op must be allowed for the field", () => {
    expect(validateAgainstCatalog(cond("kind", "gt", 3))[0]).toMatch(/cannot use "gt"/);
  });

  it("enum values must be valid", () => {
    expect(validateAgainstCatalog(cond("kind", "eq", "PAYROLL"))[0]).toMatch(/"PAYROLL" is not valid/);
    expect(validateAgainstCatalog(cond("kind", "in", ["HANDOVER", "NOPE"]))[0]).toMatch(/"NOPE"/);
    expect(validateAgainstCatalog(cond("kind", "in", ["HANDOVER", "ACCESS"]))).toEqual([]);
  });

  it("value type must be right", () => {
    const att = (c: unknown) => spec({ source: "attendance", conditions: [c] });
    expect(validateAgainstCatalog(att({ field: "late", op: "eq", value: "yes" }))[0]).toMatch(/true or false/);
    const leave = (c: unknown) => spec({ source: "leave_request", conditions: [c] });
    expect(validateAgainstCatalog(leave({ field: "days", op: "gt", value: "3" }))[0]).toMatch(/needs a number/);
    expect(validateAgainstCatalog(leave({ field: "days", op: "gt", value: 3 }))).toEqual([]);
    expect(validateAgainstCatalog(cond("lastWorkingDay", "due_within_working_days", "five"))[0]).toMatch(/whole number/);
    expect(validateAgainstCatalog(cond("lastWorkingDay", "due_within_working_days", 5.5))[0]).toMatch(/whole number/);
    expect(validateAgainstCatalog(cond("lastWorkingDay", "due_within_working_days", 5))).toEqual([]);
  });

  it("a value is required where needed and absent for is_null, not_null, is_today", () => {
    expect(validateAgainstCatalog(cond("kind", "eq"))[0]).toMatch(/needs a value/);
    expect(validateAgainstCatalog(cond("successorAcceptedAt", "is_null", true))[0]).toMatch(/takes no value/);
    expect(validateAgainstCatalog(cond("successorAcceptedAt", "not_null", "x"))[0]).toMatch(/takes no value/);
    const today = spec({ source: "attendance", conditions: [{ field: "workDate", op: "is_today", value: 1 }] });
    expect(validateAgainstCatalog(today)[0]).toMatch(/takes no value/);
    expect(validateAgainstCatalog(cond("successorAcceptedAt", "is_null"))).toEqual([]);
  });

  it("every {{token}} in title and body must be a display token of the source", () => {
    const bad = spec({
      output: {
        kind: "finding",
        title: "Hello {{employee.email}}",
        body: "See {{ task.title }} and {{job.title}}",
        severity: "info",
        recipient: { role: "ADMIN" },
      },
    });
    const e = validateAgainstCatalog(bad);
    expect(e).toHaveLength(2);
    expect(e[0]).toMatch(/title uses "\{\{employee\.email\}\}"/);
    expect(e[1]).toMatch(/body uses "\{\{job\.title\}\}"/);
  });

  it("a userField recipient must be in recipientFields", () => {
    const out = (userField: string) => ({
      kind: "finding",
      title: "Title here",
      body: "Body here",
      severity: "info",
      recipient: { userField },
    });
    expect(validateAgainstCatalog(spec({ output: out("owner.userId") }))).toEqual([]);
    expect(validateAgainstCatalog(spec({ output: out("employee.passwordHash") }))[0]).toMatch(/not available/);
    expect(validateAgainstCatalog(spec({ source: "application", conditions: [], output: out("employee.userId") }))[0]).toMatch(
      /use a role/,
    );
  });

  it("a weekly schedule must have a weekday (also enforced by the schema)", () => {
    const weekly = { kind: "schedule", frequency: "weekly", at: "09:00", weekday: 1 };
    expect(validateAgainstCatalog(spec({ trigger: weekly }))).toEqual([]);
    const noDay = { ...spec(), trigger: { kind: "schedule", frequency: "weekly", at: "09:00" } } as AgentSpec;
    expect(validateAgainstCatalog(noDay)[0]).toMatch(/weekday/);
  });

  it("department scope ids must exist; scope is refused on sources with no employee", () => {
    const scoped = spec({ scope: { departmentIds: ["d1", "d9"] } });
    expect(validateAgainstCatalog(scoped, { departmentIds: ["d1", "d2"] })[0]).toMatch(/Unknown department id\(s\): d9/);
    expect(validateAgainstCatalog(scoped, { departmentIds: ["d1", "d9"] })).toEqual([]);
    const app = spec({ source: "application", conditions: [], scope: { departmentIds: ["d1"] } });
    expect(validateAgainstCatalog(app, { departmentIds: ["d1"] })[0]).toMatch(/no employee/);
  });

  it("collects several problems at once", () => {
    const s = spec({
      conditions: [
        { field: "nope", op: "eq", value: 1 },
        { field: "kind", op: "gt", value: 1 },
      ],
    });
    expect(validateAgainstCatalog(s)).toHaveLength(2);
  });

  it("checkSpec reports schema errors first, then catalog errors", () => {
    expect(checkSpec({ version: 1 }).errors.length).toBeGreaterThan(0);
    expect(checkSpec(spec()).spec).toBeDefined();
    expect(checkSpec(cond("nope", "eq", 1)).errors[0]).toMatch(/not a field/);
  });

  it("display tokens are per source", () => {
    expect(displayTokens("application")).toEqual(["application.stage", "job.title"]);
  });
});
