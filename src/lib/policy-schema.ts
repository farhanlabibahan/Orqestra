// Validation for the organisation's work policy (FR-M1-07). Pure code. Owner: Person A.
import { z } from "zod";

const validZone = (z0: string) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: z0 });
    return true;
  } catch {
    return false;
  }
};

export const PolicySchema = z.object({
  timezone: z.string().refine(validZone, "Use a time zone name such as Asia/Dhaka"),
  workStart: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use the 24-hour form, for example 09:30"),
  graceMinutes: z.coerce.number().int().min(0, "At least 0").max(120, "At most 120"),
  standardHours: z.coerce.number().int().min(1, "At least 1").max(16, "At most 16"),
  weekendDays: z
    .array(z.coerce.number().int().min(0).max(6))
    .min(1, "Choose at least one weekend day")
    .max(3, "At most three weekend days")
    .transform((d) => [...new Set(d)].sort()),
  aiDailyCallCap: z.coerce.number().int().min(0, "At least 0").max(100000, "At most 100000"),
});

export type PolicyInput = z.infer<typeof PolicySchema>;

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
