"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Forbidden } from "@/server/guard";
import { addDocumentText, type AddTextResult } from "@/server/hiring/documents";
import { createJob, publishJob, updateJob, type JobInput } from "@/server/hiring/jobs";

const NO_ACCESS = { ok: false as const, error: "You do not have access to do this." };

async function guarded<T>(fn: () => Promise<T>): Promise<T | typeof NO_ACCESS | { ok: false; error: string }> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof Forbidden) return NO_ACCESS;
    console.error("hiring action failed", e);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

export async function createJobAction(input: JobInput): Promise<{ ok: false; error: string }> {
  const r = await guarded(() => createJob(input));
  if (r.ok) {
    revalidatePath("/hiring");
    redirect("/hiring");
  }
  return r;
}

export async function updateJobAction(id: string, input: JobInput) {
  return guarded(() => updateJob(id, input));
}

export async function publishJobAction(id: string) {
  return guarded(() => publishJob(id));
}

export async function addDocumentTextAction(documentId: string, text: string): Promise<AddTextResult> {
  return guarded(() => addDocumentText(documentId, text)) as Promise<AddTextResult>;
}
