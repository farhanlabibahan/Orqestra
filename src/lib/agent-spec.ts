// The agent specification (Plan 8.6). Pure Zod, no I/O. Owner: Person B.
// The same schema validates the model's output, the stored version and the
// executor's input. Closed: no code, no SQL, no URLs, no outside addresses.
import { z } from "zod";

export const SOURCES = ["attendance", "leave_request", "exit_task", "application"] as const;
export const OPS = [
  "eq",
  "neq",
  "lt",
  "lte",
  "gt",
  "gte",
  "in",
  "is_null",
  "not_null",
  "older_than_days",
  "due_within_working_days",
  "is_today",
] as const;

const Condition = z.object({
  field: z.string().max(60),
  op: z.enum(OPS),
  value: z
    .union([z.string().max(60), z.number(), z.boolean(), z.array(z.string().max(60)).max(10)])
    .optional(),
});

export const AgentSpecSchema = z.object({
  version: z.literal(1),
  name: z.string().min(3).max(60),
  job: z.string().min(5).max(200), // one sentence shown to the reviewer
  source: z.enum(SOURCES),
  scope: z.object({ departmentIds: z.array(z.string()).max(10).optional() }).optional(),
  trigger: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("manual") }),
    z.object({
      kind: z.literal("schedule"),
      frequency: z.enum(["daily", "weekdays", "weekly"]),
      at: z.string().regex(/^\d{2}:\d{2}$/),
      weekday: z.number().int().min(0).max(6).optional(),
    }),
  ]),
  conditions: z.array(Condition).max(6), // joined with AND
  output: z.object({
    kind: z.enum(["finding", "task_proposal", "reminder"]),
    title: z.string().min(3).max(120),
    body: z.string().min(3).max(500), // merge tokens like {{employee.name}}
    severity: z.enum(["info", "attention"]),
    recipient: z.union([
      z.object({ role: z.enum(["ADMIN", "MANAGER", "OWNER"]) }),
      z.object({ userField: z.string().max(60) }),
    ]),
  }),
  limits: z.object({
    maxPerRun: z.number().int().min(1).max(100),
    maxRemindersPerDay: z.number().int().min(1).max(100),
  }),
});

export type AgentSpec = z.infer<typeof AgentSpecSchema>;
