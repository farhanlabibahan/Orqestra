"use server";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { cancelLeave, decideLeave, LeaveError, requestLeave, updateLeaveType } from "@/server/hr/leave";

export type LeaveState = { error?: string; ok?: boolean; days?: number };

function wrap<A extends unknown[]>(fn: (...a: A) => Promise<LeaveState | void>) {
  return async (...a: A): Promise<LeaveState> => {
    try {
      return (await fn(...a)) ?? { ok: true };
    } catch (e) {
      if (e instanceof LeaveError) return { error: e.message };
      throw e;
    }
  };
}

export const requestLeaveAction = wrap(async (_p: LeaveState, fd: FormData) => {
  const r = await requestLeave({
    typeId: String(fd.get("typeId") ?? ""), startDate: String(fd.get("startDate") ?? ""), endDate: String(fd.get("endDate") ?? ""),
    reason: String(fd.get("reason") ?? "") || undefined,
  });
  revalidatePath("/portal/leave");
  revalidatePath("/leave/team");
  revalidatePath("/dashboard");
  return { ok: true, days: r.days };
});

export const cancelLeaveAction = wrap(async (id: string) => {
  await cancelLeave(id);
  revalidatePath("/portal/leave");
  revalidatePath("/leave/team");
  revalidatePath("/dashboard");
});

export const decideLeaveAction = wrap(async (id: string, decision: "APPROVED" | "REJECTED", note: string) => {
  await decideLeave(id, decision, note);
  revalidatePath("/portal/leave");
  revalidatePath("/leave/team");
  revalidatePath("/dashboard");
});

export const updateLeaveTypeAction = wrap(async (id: string, days: number) => {
  await updateLeaveType(id, days);
  revalidatePath("/portal/leave");
  revalidatePath("/settings");
});

/** Remembers when the manager last opened the team page, so newer pending requests show as new. */
export async function markTeamSeen(): Promise<void> {
  (await cookies()).set("orq_leave_seen", String(Date.now()), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
}
