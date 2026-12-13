// The catalog: the only door from a spec to the database (Plan 8.6, FR-M7-08..11).
// Owner: Person B. Pure data and pure functions, no I/O.
//
// Sensitive fields are deliberately ABSENT (FR-M7-09): leave reason and decision
// note, offer amount, scorecard ratings and notes, candidate name/email/phone,
// evaluation text, and any password or token field. catalog.test.ts fails if
// one of them is ever added.
import { AgentSpecSchema, OPS, SPEC_LIMITS, type AgentOp, type AgentSource, type AgentSpec } from "@/lib/agent-spec";

export type FieldType = "string" | "number" | "boolean" | "date" | "enum";

export type CatalogField = {
  /** Database column path. Used by the executor only; NEVER sent to a model. */
  column: string;
  type: FieldType;
  /** PostgreSQL date, represented by Prisma as midnight UTC for the calendar day. */
  calendarDate?: true;
  /** Operators a condition on this field may use. Empty means display-only. */
  ops: readonly AgentOp[];
  values?: readonly string[];
  /** Merge token usable in a title or body, for example employee.name. */
  display?: string;
  description: string;
};

export type CatalogSource = {
  model: "attendance" | "leaveRequest" | "exitTask" | "application";
  /** Path from the row to its Employee. Absent: the row has no employee. */
  employeePath?: string;
  label: string; // plain words for the model and for renderSpec
  fields: Record<string, CatalogField>;
  recipientFields: readonly string[];
};

export const CATALOG: Record<AgentSource, CatalogSource> = {
  attendance: {
    model: "attendance",
    employeePath: "employee",
    label: "attendance records (one per employee per working day)",
    fields: {
      late: { column: "late", type: "boolean", ops: ["eq"], description: "checked in after the grace time" },
      workDate: {
        column: "workDate",
        type: "date",
        calendarDate: true,
        ops: ["is_today", "older_than_days"],
        description: "the working day of the record",
      },
      checkInAt: { column: "checkInAt", type: "date", ops: ["is_null", "not_null"], description: "check-in time" },
      checkOutAt: { column: "checkOutAt", type: "date", ops: ["is_null", "not_null"], description: "check-out time" },
      "employee.name": {
        column: "employee.user.name",
        type: "string",
        ops: [],
        display: "employee.name",
        description: "name of the employee",
      },
    },
    recipientFields: ["employee.userId"],
  },
  leave_request: {
    model: "leaveRequest",
    employeePath: "employee",
    label: "leave requests",
    fields: {
      state: {
        column: "state",
        type: "enum",
        ops: ["eq", "neq", "in"],
        values: ["PENDING", "APPROVED", "REJECTED", "CANCELLED"],
        description: "where the request is in the approval flow",
      },
      createdAt: {
        column: "createdAt",
        type: "date",
        ops: ["older_than_days"],
        description: "when the request was made",
      },
      startDate: {
        column: "startDate",
        type: "date",
        calendarDate: true,
        ops: ["due_within_working_days", "is_today"],
        description: "first day of leave",
      },
      days: {
        column: "days",
        type: "number",
        ops: ["gt", "gte", "lt", "lte"],
        display: "leave.days",
        description: "number of leave days requested",
      },
      "employee.name": {
        column: "employee.user.name",
        type: "string",
        ops: [],
        display: "employee.name",
        description: "name of the employee",
      },
    },
    recipientFields: ["employee.manager.userId", "employee.userId"],
  },
  exit_task: {
    model: "exitTask",
    employeePath: "case.employee",
    label: "exit tasks of people who are leaving",
    fields: {
      kind: {
        column: "kind",
        type: "enum",
        ops: ["eq", "in"],
        values: ["HANDOVER", "ACCESS", "ASSET", "KNOWLEDGE"],
        display: "task.kind",
        description: "type of exit task",
      },
      state: {
        column: "state",
        type: "enum",
        ops: ["eq"],
        values: ["OPEN", "DONE"],
        description: "whether the task is finished",
      },
      successorAcceptedAt: {
        column: "successorAcceptedAt",
        type: "date",
        ops: ["is_null", "not_null"],
        description: "when the named successor accepted the handover",
      },
      dueOn: {
        column: "dueOn",
        type: "date",
        calendarDate: true,
        ops: ["due_within_working_days", "older_than_days"],
        description: "due date of the task",
      },
      lastWorkingDay: {
        column: "case.lastWorkingDay",
        type: "date",
        calendarDate: true,
        ops: ["due_within_working_days", "older_than_days"],
        description: "last working day of the person who is leaving",
      },
      title: { column: "title", type: "string", ops: [], display: "task.title", description: "title of the task" },
      "employee.name": {
        column: "case.employee.user.name",
        type: "string",
        ops: [],
        display: "employee.name",
        description: "name of the person who is leaving",
      },
    },
    recipientFields: ["case.employee.manager.userId", "owner.userId"],
  },
  // FR-M7-11: no employee path and no candidate personal fields. Role recipients only.
  application: {
    model: "application",
    label: "job applications (no personal details of the applicant)",
    fields: {
      stage: {
        column: "stage",
        type: "enum",
        ops: ["eq", "in"],
        values: ["APPLIED", "SCREEN", "INTERVIEW", "OFFER", "HIRED", "REJECTED"],
        display: "application.stage",
        description: "pipeline stage",
      },
      stageChangedAt: {
        column: "stageChangedAt",
        type: "date",
        ops: ["older_than_days"],
        description: "when the stage last changed",
      },
      "job.title": { column: "job.title", type: "string", ops: [], display: "job.title", description: "title of the job" },
    },
    recipientFields: [],
  },
};

const RECIPIENT_HELP: Record<string, string> = {
  "employee.userId": "the employee the row belongs to",
  "employee.manager.userId": "the manager of the employee the row belongs to",
  "case.employee.manager.userId": "the manager of the person who is leaving",
  "owner.userId": "the employee who owns the task",
};

const OP_HELP: Record<AgentOp, string> = {
  eq: "equals; value of the field's type",
  neq: "does not equal; value of the field's type",
  lt: "less than; value is a number",
  lte: "less than or equal; value is a number",
  gt: "greater than; value is a number",
  gte: "greater than or equal; value is a number",
  in: "is one of; value is a list of allowed values",
  is_null: "has no value; do not give a value",
  not_null: "has a value; do not give a value",
  older_than_days: "date is more than N days ago; value is a whole number of days",
  due_within_working_days: "date is from today to N working days ahead; value is a whole number of working days",
  is_today: "date is today; do not give a value",
};

export function displayTokens(source: AgentSource): string[] {
  const out = Object.values(CATALOG[source].fields)
    .map((f) => f.display)
    .filter((d): d is string => !!d);
  return [...new Set(out)];
}

export function sourceHasEmployee(source: AgentSource): boolean {
  return CATALOG[source].employeePath !== undefined;
}

/** What the compile-agent model is shown (FR-M7-08). No column paths, no sensitive fields. */
export function catalogSummary() {
  const sources: Record<string, unknown> = {};
  for (const [name, src] of Object.entries(CATALOG)) {
    const fields: Record<string, unknown> = {};
    for (const [fname, f] of Object.entries(src.fields)) {
      if (f.ops.length === 0) continue; // display-only fields appear under displayTokens
      fields[fname] = {
        type: f.type,
        ops: f.ops,
        ...(f.values ? { values: f.values } : {}),
        description: f.description,
      };
    }
    sources[name] = {
      description: src.label,
      hasEmployee: src.employeePath !== undefined,
      fields,
      displayTokens: displayTokens(name as AgentSource),
      recipientFields: src.recipientFields.map((field) => ({ field, description: RECIPIENT_HELP[field] ?? field })),
    };
  }
  return {
    sources,
    operators: Object.fromEntries(OPS.map((o) => [o, OP_HELP[o]])),
    outputKinds: ["finding", "task_proposal", "reminder"],
    severities: ["info", "attention"],
    roleRecipients: {
      ADMIN: "all admins",
      OWNER: "all owners",
      MANAGER: "the manager of the employee the row belongs to; all admins when there is none or the source has no employee",
    },
    triggers: {
      manual: "run by a person",
      schedule: "frequency daily, weekdays or weekly; at HH:MM; weekday 0 (Sunday) to 6 for weekly",
    },
    limits: {
      maxConditions: SPEC_LIMITS.maxConditions,
      maxPerRun: `${SPEC_LIMITS.minCap} to ${SPEC_LIMITS.maxCap}`,
      maxRemindersPerDay: `${SPEC_LIMITS.minCap} to ${SPEC_LIMITS.maxCap}`,
    },
  };
}

export type CatalogSummary = ReturnType<typeof catalogSummary>;

const NO_VALUE_OPS: readonly AgentOp[] = ["is_null", "not_null", "is_today"];
const TOKEN = /\{\{\s*([^{}]*?)\s*\}\}/g;

export type ValidateOptions = {
  /** Existing department ids. When omitted, scope ids are not checked (pure function). */
  departmentIds?: readonly string[];
};

function checkValue(
  idx: string,
  field: string,
  f: CatalogField,
  op: AgentOp,
  value: unknown,
  out: string[],
) {
  if (NO_VALUE_OPS.includes(op)) {
    if (value !== undefined) out.push(`${idx}: "${op}" takes no value, remove it.`);
    return;
  }
  if (value === undefined) {
    out.push(`${idx}: "${op}" on "${field}" needs a value.`);
    return;
  }
  if (op === "older_than_days" || op === "due_within_working_days") {
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 365) {
      out.push(`${idx}: "${op}" needs a whole number of days between 0 and 365.`);
    }
    return;
  }
  if (op === "in") {
    if (!Array.isArray(value) || value.length === 0) {
      out.push(`${idx}: "in" needs a non-empty list of text values.`);
      return;
    }
    if (f.values) {
      const bad = value.filter((v) => !f.values!.includes(v));
      if (bad.length) out.push(`${idx}: ${bad.map((b) => `"${b}"`).join(", ")} not valid for "${field}"; use ${f.values.join(", ")}.`);
    }
    return;
  }
  if (op === "lt" || op === "lte" || op === "gt" || op === "gte") {
    if (typeof value !== "number") out.push(`${idx}: "${op}" needs a number.`);
    return;
  }
  // eq / neq
  if (f.type === "boolean" && typeof value !== "boolean") out.push(`${idx}: "${field}" needs true or false.`);
  else if (f.type === "number" && typeof value !== "number") out.push(`${idx}: "${field}" needs a number.`);
  else if (f.type === "enum") {
    if (typeof value !== "string" || !f.values!.includes(value)) {
      out.push(`${idx}: "${String(value)}" is not valid for "${field}"; use ${f.values!.join(", ")}.`);
    }
  } else if (f.type === "string" && typeof value !== "string") out.push(`${idx}: "${field}" needs text.`);
}

/** FR-M7-13. Returns plain-language messages; an empty list means the spec fits the catalog. */
export function validateAgainstCatalog(spec: AgentSpec, opts: ValidateOptions = {}): string[] {
  const out: string[] = [];
  const src = CATALOG[spec.source];
  if (!src) return [`Unknown source "${spec.source}".`];

  spec.conditions.forEach((c, i) => {
    const idx = `Condition ${i + 1}`;
    const f = Object.hasOwn(src.fields, c.field) ? src.fields[c.field] : undefined;
    if (!f || f.ops.length === 0) {
      const usable = Object.entries(src.fields).filter(([, x]) => x.ops.length > 0).map(([k]) => k);
      out.push(`${idx}: "${c.field}" is not a field of ${spec.source}; use one of ${usable.join(", ")}.`);
      return;
    }
    if (!f.ops.includes(c.op)) {
      out.push(`${idx}: "${c.field}" cannot use "${c.op}"; allowed: ${f.ops.join(", ")}.`);
      return;
    }
    checkValue(idx, c.field, f, c.op, c.value, out);
  });

  const tokens = displayTokens(spec.source);
  for (const part of ["title", "body"] as const) {
    for (const m of spec.output[part].matchAll(TOKEN)) {
      if (!tokens.includes(m[1])) {
        out.push(`The ${part} uses "{{${m[1]}}}", which is not available for ${spec.source}; allowed: ${tokens.join(", ") || "none"}.`);
      }
    }
  }

  const r = spec.output.recipient;
  if ("userField" in r && !src.recipientFields.includes(r.userField)) {
    out.push(
      `Recipient field "${r.userField}" is not available for ${spec.source}; ` +
        (src.recipientFields.length ? `use one of ${src.recipientFields.join(", ")} or a role.` : "use a role."),
    );
  }

  const t = spec.trigger;
  if (t.kind === "schedule" && t.frequency === "weekly" && t.weekday === undefined) {
    out.push("A weekly schedule needs a weekday (0 = Sunday to 6 = Saturday).");
  }

  const ids = spec.scope?.departmentIds;
  if (ids && ids.length) {
    if (!sourceHasEmployee(spec.source)) {
      out.push(`${spec.source} has no employee, so it cannot be limited to departments.`);
    } else if (opts.departmentIds) {
      const missing = ids.filter((d) => !opts.departmentIds!.includes(d));
      if (missing.length) out.push(`Unknown department id(s): ${missing.join(", ")}.`);
    }
  }
  return out;
}

/** Convenience for stored specs: schema first, then catalog. */
export function checkSpec(raw: unknown, opts: ValidateOptions = {}): { spec?: AgentSpec; errors: string[] } {
  const parsed = AgentSpecSchema.safeParse(raw);
  if (!parsed.success) {
    return { errors: parsed.error.issues.map((i) => `${i.path.join(".") || "spec"}: ${i.message}`) };
  }
  const errors = validateAgainstCatalog(parsed.data, opts);
  return errors.length ? { errors } : { spec: parsed.data, errors: [] };
}
