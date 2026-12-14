"use server";
import { revalidatePath } from "next/cache";
import { checkIn, checkOut, type CheckResult } from "@/server/hr/attendance";

export async function checkInAction(): Promise<CheckResult> {
  const r = await checkIn();
  revalidatePath("/portal");
  revalidatePath("/portal/attendance");
  revalidatePath("/attendance");
  revalidatePath("/dashboard");
  return r;
}

export async function checkOutAction(): Promise<CheckResult> {
  const r = await checkOut();
  revalidatePath("/portal");
  revalidatePath("/portal/attendance");
  revalidatePath("/attendance");
  revalidatePath("/dashboard");
  return r;
}
