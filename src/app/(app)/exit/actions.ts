"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { acceptSuccessor, assignSuccessor, closeExitCase, ExitError, openExitCase, setTaskState } from "@/server/hr/exit";

export type ExitFormState = { error?: string; ok?: boolean };

async function run(caseId: string, fn: () => Promise<void>): Promise<ExitFormState> {
  try {
    await fn();
    revalidatePath(`/exit/${caseId}`);
    revalidatePath("/exit");
    return { ok: true };
  } catch (e) {
    if (e instanceof ExitError) return { error: e.message };
    throw e;
  }
}

export async function openExitCaseAction(_p: ExitFormState, fd: FormData): Promise<ExitFormState> {
  let id: string;
  try {
    const r = await openExitCase({
      employeeId: String(fd.get("employeeId") ?? ""),
      lastWorkingDay: String(fd.get("lastWorkingDay") ?? ""),
      reasonCode: String(fd.get("reasonCode") ?? ""),
      responsibilities: String(fd.get("responsibilities") ?? "").split("\n").map((s) => s.trim()).filter(Boolean),
    });
    id = r.id;
    revalidatePath("/exit");
  } catch (e) {
    if (e instanceof ExitError) return { error: e.message };
    throw e;
  }
  redirect(`/exit/${id}`);
}

export async function assignSuccessorAction(caseId: string, taskId: string, successorId: string): Promise<ExitFormState> {
  return run(caseId, () => assignSuccessor(taskId, successorId));
}
export async function acceptHandoverAction(caseId: string, taskId: string): Promise<ExitFormState> {
  return run(caseId, () => acceptSuccessor(taskId));
}
export async function setTaskStateAction(caseId: string, taskId: string, state: "DONE" | "OPEN"): Promise<ExitFormState> {
  return run(caseId, () => setTaskState(taskId, state));
}
export async function closeCaseAction(caseId: string, reason: string): Promise<ExitFormState> {
  return run(caseId, () => closeExitCase(caseId, reason || undefined));
}
