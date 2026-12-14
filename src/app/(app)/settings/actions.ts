"use server";
import { revalidatePath } from "next/cache";
import { addHoliday, PolicyError, removeHoliday, updatePolicy } from "@/server/hr/policy";

export type SettingsState = { error?: string; fieldErrors?: Record<string, string>; ok?: boolean };

export async function savePolicyAction(_p: SettingsState, fd: FormData): Promise<SettingsState> {
  try {
    await updatePolicy({
      timezone: String(fd.get("timezone") ?? ""),
      workStart: String(fd.get("workStart") ?? ""),
      graceMinutes: String(fd.get("graceMinutes") ?? ""),
      standardHours: String(fd.get("standardHours") ?? ""),
      weekendDays: fd.getAll("weekendDays").map(String),
      aiDailyCallCap: String(fd.get("aiDailyCallCap") ?? ""),
    });
    revalidatePath("/settings");
    revalidatePath("/attendance");
    revalidatePath("/portal/attendance");
    return { ok: true };
  } catch (e) {
    if (e instanceof PolicyError) return { error: e.message, fieldErrors: e.fieldErrors };
    throw e;
  }
}

export async function addHolidayAction(_p: SettingsState, fd: FormData): Promise<SettingsState> {
  try {
    await addHoliday(String(fd.get("name") ?? ""), String(fd.get("date") ?? ""));
    revalidatePath("/attendance");
    revalidatePath("/portal/attendance");
    revalidatePath("/settings");
    return { ok: true };
  } catch (e) {
    if (e instanceof PolicyError) return { error: e.message };
    throw e;
  }
}

export async function removeHolidayAction(id: string): Promise<void> {
  await removeHoliday(id);
  revalidatePath("/attendance");
  revalidatePath("/portal/attendance");
  revalidatePath("/settings");
}
