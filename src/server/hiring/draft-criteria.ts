// "Suggest criteria" for the job editor (FR-M9-02, AI-21). Owner: Person C.
// The model's list is a draft: this function never writes to the database. The recruiter edits it and
// presses Save, which goes through the normal criteria checks (protected terms, 4 to 8 items).
import { z } from "zod";
import { AiUnavailable, runTask } from "@/server/ai/client";
import { DRAFT_CRITERIA_PROMPT_VERSION } from "@/server/ai/prompts";
import type { DraftCriteriaIn, DraftCriteriaOut } from "@/server/ai/schemas";
import { requireRole } from "@/server/guard";
import { protectedWarning } from "./criteria";

export const DRAFT_MSG = {
  needText: "Add a job title and a description of a few lines first.",
  aiDown: "AI is unavailable. Write the criteria by hand.",
} as const;

const DraftInput = z.object({
  jobTitle: z.string().trim().min(2).max(120),
  description: z.string().trim().min(10).max(6000),
});

export type DraftedCriterion = { label: string; must: boolean; warning: string | null };
export type DraftResult =
  | { ok: true; criteria: DraftedCriterion[]; promptVersion: string }
  | { ok: false; error: string; aiUnavailable?: boolean };

export async function draftCriteriaWith(
  run: (input: DraftCriteriaIn) => Promise<DraftCriteriaOut>,
  jobTitle: string,
  description: string,
): Promise<DraftResult> {
  const parsed = DraftInput.safeParse({ jobTitle, description: description.slice(0, 6000) });
  if (!parsed.success) return { ok: false, error: DRAFT_MSG.needText };
  try {
    const out = await run(parsed.data);
    return {
      ok: true,
      promptVersion: DRAFT_CRITERIA_PROMPT_VERSION,
      // The protected-term warning applies to drafted labels too; the recruiter must fix them before saving.
      criteria: out.criteria.map((c) => ({ label: c.label.trim(), must: c.must, warning: protectedWarning(c.label) })),
    };
  } catch (e) {
    if (e instanceof AiUnavailable) return { ok: false, error: DRAFT_MSG.aiDown, aiUnavailable: true };
    throw e;
  }
}

/** Recruiter, Admin or Owner. Returns a draft; nothing is saved. */
export async function draftCriteria(jobTitle: string, description: string): Promise<DraftResult> {
  await requireRole("RECRUITER", "ADMIN", "OWNER");
  return draftCriteriaWith((input) => runTask<DraftCriteriaOut>("draft-criteria", input), jobTitle, description);
}
