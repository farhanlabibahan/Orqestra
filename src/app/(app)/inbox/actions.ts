"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Forbidden } from "@/server/guard";
import { decideProposal, InboxError } from "@/server/agents/inbox";
import type { AgentActionState } from "@/app/(app)/agents/actions";

export async function decideProposalAction(
  proposalId: string, decision: "ACCEPTED" | "DISMISSED", _previous: AgentActionState, form: FormData,
): Promise<AgentActionState> {
  try {
    await decideProposal(proposalId, decision, String(form.get("reason") ?? ""), String(form.get("note") ?? ""));
    revalidatePath("/agents");
    revalidatePath("/inbox");
  } catch (error) {
    if (error instanceof InboxError) return { error: error.message };
    if (error instanceof Forbidden) return { error: "Sign in to decide a proposal." };
    return { error: "Could not save this decision. Try again." };
  }
  if (decision === "ACCEPTED") redirect(`/inbox/${proposalId}`);
  return {};
}
