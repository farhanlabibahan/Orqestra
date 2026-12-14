"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { rolesFor } from "@/lib/roles";
import { agentText } from "@/lib/agent-text";
import { db } from "@/server/db";
import { emit } from "@/server/events";
import { Forbidden, requireRole } from "@/server/guard";
import { AiUnavailable } from "@/server/ai/client";
import { COMPILE_EXAMPLES } from "@/server/ai/providers/fixtures";
import { checkSpec } from "@/server/agents/catalog";
import { compileAgent } from "@/server/agents/compile";
import { AgentNotPublished, dryRunAgentVersion, runAgentVersion } from "@/server/agents/executor";
import { openPreview, sealPreview } from "@/server/agents/preview";
import { lookupRecipientNames, type RenderedProposal } from "@/server/agents/proposals";
import { renderSpec } from "@/server/agents/render-spec";
import { recordAgentRunEvents } from "@/server/agents/run-events";
import { AgentVersionError, copyBuiltinAgent, createDraftVersion, publishVersion, readVersionDetails, rejectVersion, setAgentPaused, submitVersionForReview } from "@/server/agents/versions";

export type AgentActionState = { error?: string };
export type CompileState = {
  error?: string;
  unavailable?: boolean;
  preview?: { token: string; rule: string[][]; assumptions: string[]; unsupported: string[]; promptVersion: string };
};
export type DryRunState = {
  error?: string;
  versionId?: string;
  sample?: { matched: number; overflow: number; rows: RenderedProposal[]; recipientNames: Record<string, string> };
};

function message(error: unknown, fallback: string) {
  if (error instanceof AgentVersionError || error instanceof AgentNotPublished) return error.message;
  if (error instanceof Forbidden) return "You do not have access to do this.";
  return fallback;
}

export async function changeAgentPause(agentId: string, paused: boolean): Promise<AgentActionState> {
  try {
    await setAgentPaused(agentId, paused);
    revalidatePath("/agents");
    return {};
  } catch (error) {
    return { error: message(error, "Could not change the agent status. Try again.") };
  }
}

export async function compileAgentAction(agentId: string | undefined, _previous: CompileState, form: FormData): Promise<CompileState> {
  try {
    const actor = await requireRole(...rolesFor("agents.manage"));
    const request = String(form.get("request") ?? "").trim();
    const selected = form.get("example");
    const example = selected !== null ? COMPILE_EXAMPLES[Number(selected)] : undefined;
    const manual = example && checkSpec(example.output.spec).spec;
    const mock = !process.env.AI_PROVIDER || process.env.AI_PROVIDER === "mock";
    const translatedExample = mock ? COMPILE_EXAMPLES.find((item) => agentText(actor.locale, item.request) === request) : undefined;
    const result = manual
      ? { ok: true as const, spec: manual, assumptions: example.output.assumptions, unsupported: example.output.unsupported, promptVersion: "manual-example-v1" }
      : await compileAgent(translatedExample?.request ?? request);
    if (!result.ok) return { error: [...result.errors, ...result.unsupported].map((text) => agentText(actor.locale, text)).join(" ") };
    if (!example) await emit(actor.id, "agent.compiled", "User", actor.id, { promptVersion: result.promptVersion });
    const { assumptions, unsupported, promptVersion, spec } = result;
    return { preview: {
      token: sealPreview(actor.id, example?.request ?? request, result, agentId),
      rule: renderSpec(spec, actor.locale), assumptions, unsupported, promptVersion,
    } };
  } catch (error) {
    if (error instanceof AiUnavailable) return { unavailable: true, error: "AI is unavailable. You can continue manually." };
    return { error: message(error, "Could not compile this agent. Try again.") };
  }
}

export async function previewDryRun(token: string, previous: DryRunState): Promise<DryRunState> {
  let versionId = previous.versionId;
  try {
    const actor = await requireRole(...rolesFor("agents.manage"));
    const preview = openPreview(actor.id, token);
    if (!preview) return { error: "Compile your request again before running a preview." };
    if (versionId) {
      const saved = await db.agentVersion.findUnique({ where: { id: versionId }, include: { agent: { select: { authorId: true } } } });
      if (!saved || saved.publishedAt || saved.request !== preview.request ||
          readVersionDetails(saved.assumptions, saved.agent.authorId).authorId !== actor.id) {
        return { error: "The saved draft could not be verified. Compile your request again." };
      }
    } else {
      const { spec, assumptions, unsupported, promptVersion } = preview.compiled;
      const draft = await createDraftVersion({ request: preview.request, spec, assumptions, unsupported, promptVersion }, preview.agentId);
      versionId = draft.id;
    }
    const { run, sample } = await dryRunAgentVersion(versionId);
    await recordAgentRunEvents(actor.id, run);
    return {
      versionId,
      sample: { matched: run.matched, overflow: run.overflow, rows: sample, recipientNames: await lookupRecipientNames(db, sample) },
    };
  } catch (error) {
    return { versionId, error: message(error, "The dry run could not finish. Try again.") };
  }
}

export async function submitAgentReview(versionId: string): Promise<AgentActionState> {
  try {
    await submitVersionForReview(versionId);
    revalidatePath("/agents");
  } catch (error) {
    return { error: message(error, "Could not submit this version for review. Try again.") };
  }
  redirect(`/agents/review/${versionId}`);
}

export async function decideAgentVersion(
  decision: "publish" | "reject", versionId: string, _previous: AgentActionState, form: FormData,
): Promise<AgentActionState> {
  try {
    if (decision === "publish") await publishVersion(versionId);
    else await rejectVersion(versionId, String(form.get("note") ?? ""));
    revalidatePath("/agents");
    revalidatePath(`/agents/review/${versionId}`);
    return {};
  } catch (error) {
    return { error: message(error, "Could not save the review decision. Try again.") };
  }
}

export async function refreshAgentDryRun(versionId: string): Promise<AgentActionState> {
  try {
    const actor = await requireRole(...rolesFor("agents.manage"));
    const version = await db.agentVersion.findUniqueOrThrow({ where: { id: versionId }, include: { agent: true } });
    const details = readVersionDetails(version.assumptions, version.agent.authorId);
    if (version.publishedAt || details.authorId !== actor.id || details.reviewState === "rejected") {
      throw new AgentVersionError("Only the author can dry-run this unpublished version.");
    }
    const { run } = await dryRunAgentVersion(versionId);
    await recordAgentRunEvents(actor.id, run);
    revalidatePath(`/agents/review/${versionId}`);
    return {};
  } catch (error) {
    return { error: message(error, "The dry run could not finish. Try again.") };
  }
}

export async function runPublishedAgent(versionId: string): Promise<AgentActionState> {
  try {
    const actor = await requireRole(...rolesFor("agents.manage"));
    const run = await runAgentVersion(versionId, { trigger: "manual" });
    await recordAgentRunEvents(actor.id, run);
    revalidatePath("/agents");
    revalidatePath(`/agents/review/${versionId}`);
    revalidatePath("/inbox");
    return run.error ? { error: run.error } : {};
  } catch (error) {
    return { error: message(error, "Could not run this agent. Try again.") };
  }
}

export async function copyBuiltinAgentAction(agentId: string): Promise<AgentActionState> {
  let draft;
  try {
    draft = await copyBuiltinAgent(agentId);
    revalidatePath("/agents");
  } catch (error) {
    return { error: message(error, "Could not copy this agent. Try again.") };
  }
  redirect(`/agents/review/${draft.id}`);
}
