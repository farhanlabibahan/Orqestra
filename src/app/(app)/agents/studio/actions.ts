"use server";

import { revalidatePath } from "next/cache";
import { rolesFor } from "@/lib/roles";
import { compileAgent } from "@/server/agents/compile";
import { db } from "@/server/db";
import { requireRole } from "@/server/guard";
import { recordLogbookEvent } from "@/server/platform/logbook";
import { heavyActionThrottle } from "@/server/throttle";

type DraftState = { error?: string; saved?: string };

/** Compiles a draft for review. It does not publish the agent or run any actions. */
export async function prepareAgentDraft(_state: DraftState, form: FormData): Promise<DraftState> {
  const actor = await requireRole(...rolesFor("agents.manage"));
  if (!heavyActionThrottle.hit(`agent-draft:${actor.id}`).allowed) {
    return { error: "Please wait a moment before preparing another draft." };
  }
  const request = String(form.get("request") ?? "").trim();
  try {
    const result = await compileAgent(request);
    if (!result.ok) return { error: "Could not prepare a valid draft. Describe what it should check and when it should run." };
    if (result.unsupported.length) return { error: "Part of this request is unsupported. Narrow it to one check before saving a draft." };
    const draft = await db.agentDefinition.create({
      data: { name: result.spec.name, authorId: actor.id,
        versions: { create: { number: 1, spec: result.spec, request, assumptions: result.assumptions } } },
      select: { name: true },
    });
    revalidatePath("/agents");
    return { saved: draft.name };
  } catch {
    const reference = await recordLogbookEvent("agent.job_failed");
    return { error: `Could not prepare this draft.${reference ? ` Reference: ${reference}` : ""}` };
  }
}
