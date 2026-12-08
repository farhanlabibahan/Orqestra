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
export const ROLES = ["ADMIN", "MANAGER", "OWNER"] as const;
export const OUTPUT_KINDS = ["finding", "task_proposal", "reminder"] as const;
export const SPEC_LIMITS = { maxConditions: 6, minCap: 1, maxCap: 100 } as const;

export type AgentSource = (typeof SOURCES)[number];
export type AgentOp = (typeof OPS)[number];

// FR-M7-01: free text may not smuggle in a link or an outside address, because
// a spec is data for the rules engine, never a way to reach outside the org.
const OUTSIDE = /https?:\/\/|www\.|[\w.+-]+@[\w-]+\.[\w.-]+/i;
const plain = (s: string) => !OUTSIDE.test(s);
const PLAIN_MSG = "must not contain links or email addresses";

const Condition = z.strictObject({
  field: z.string().max(60),
  op: z.enum(OPS),
  value: z
    .union([
      z.string().max(60).refine(plain, PLAIN_MSG),
      z.number(),
      z.boolean(),
      z.array(z.string().max(60).refine(plain, PLAIN_MSG)).max(10),
    ])
    .optional(),
});

const Trigger = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("manual") }),
  z.strictObject({
    kind: z.literal("schedule"),
    frequency: z.enum(["daily", "weekdays", "weekly"]),
    at: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "must be a time as HH:MM"),
    weekday: z.number().int().min(0).max(6).optional(), // 0 = Sunday
  }),
]);

export const AgentSpecSchema = z
  .strictObject({
    version: z.literal(1),
    name: z.string().min(3).max(60).refine(plain, PLAIN_MSG),
    job: z.string().min(5).max(200).refine(plain, PLAIN_MSG), // one sentence shown to the reviewer
    source: z.enum(SOURCES),
    scope: z.strictObject({ departmentIds: z.array(z.string()).max(10).optional() }).optional(),
    trigger: Trigger,
    conditions: z.array(Condition).max(SPEC_LIMITS.maxConditions), // joined with AND
    output: z.strictObject({
      kind: z.enum(OUTPUT_KINDS),
      title: z.string().min(3).max(120).refine(plain, PLAIN_MSG),
      body: z.string().min(3).max(500).refine(plain, PLAIN_MSG), // merge tokens like {{employee.name}}
      severity: z.enum(["info", "attention"]),
      recipient: z.union([
        z.strictObject({ role: z.enum(ROLES) }),
        z.strictObject({ userField: z.string().max(60) }),
      ]),
    }),
    limits: z.strictObject({
      maxPerRun: z.number().int().min(SPEC_LIMITS.minCap).max(SPEC_LIMITS.maxCap),
      maxRemindersPerDay: z.number().int().min(SPEC_LIMITS.minCap).max(SPEC_LIMITS.maxCap),
    }),
  })
  .superRefine((spec, ctx) => {
    // FR-M7-05: a weekly schedule is meaningless without a day.
    if (
      spec.trigger.kind === "schedule" &&
      spec.trigger.frequency === "weekly" &&
      spec.trigger.weekday === undefined
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["trigger", "weekday"],
        message: "a weekly schedule needs a weekday (0 = Sunday to 6 = Saturday)",
      });
    }
  });

export type AgentSpec = z.infer<typeof AgentSpecSchema>;
export type AgentCondition = AgentSpec["conditions"][number];
