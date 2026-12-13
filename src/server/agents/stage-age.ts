import type { Prisma } from "@prisma/client";
import { z } from "zod";

const stageNames = ["APPLIED", "SCREEN", "INTERVIEW", "OFFER"] as const;
const StageAgeSchema = z.partialRecord(z.enum(stageNames), z.number().int().positive().max(365));
export type StageAgeRules = z.infer<typeof StageAgeSchema>;
export const DAY_MS = 86_400_000;

export function readStageAgeRules(raw = process.env.AGENT_STAGE_AGE_DAYS): StageAgeRules {
  if (!raw?.trim()) return {};
  try {
    return StageAgeSchema.parse(JSON.parse(raw));
  } catch {
    throw new Error("AGENT_STAGE_AGE_DAYS must map open application stages to whole days from 1 to 365.");
  }
}

export function stageAgeFilters(now: Date, rules: StageAgeRules): Prisma.ApplicationWhereInput[] {
  return stageNames.flatMap((stage) => {
    const days = rules[stage];
    return days === undefined ? [] : [{ stage, stageChangedAt: { lt: new Date(now.getTime() - days * DAY_MS) } }];
  });
}
