"use server";
import { revalidatePath } from "next/cache";
import { PHOTO_MAX_BYTES, PhotoError, removeEmployeePhoto, saveEmployeePhoto } from "@/server/hr/photos";
import { createDepartment, createEmployee, EmployeeError, resendInvite, setActive, updateEmployee, type EmployeeInput } from "@/server/hr/employees";

export type FormState = { error?: string; link?: string; emailed?: boolean; ok?: boolean; employeeId?: string };

export async function createEmployeeAction(_p: FormState, fd: FormData): Promise<FormState> {
  const s = (k: string) => String(fd.get(k) ?? "");
  try {
    const r = await createEmployee({
      name: s("name"), email: s("email"), title: s("title"), startDate: s("startDate"),
      role: s("role") as EmployeeInput["role"], departmentId: s("departmentId") || undefined, managerId: s("managerId") || undefined,
      onboardingEmail: s("onboardingEmail"), onboardingApplicationId: s("onboardingApplicationId") || undefined,
      onboardingContactConfirmed: fd.get("onboardingContactConfirmed") === "on",
      mailboxConfirmed: fd.get("mailboxConfirmed") === "on",
    });
    revalidatePath("/employees");
    return { ok: true, employeeId: r.id, emailed: r.emailed, ...(r.emailed ? {} : { link: r.link, error: r.error }) };
  } catch (e) {
    if (e instanceof EmployeeError) return { error: e.message };
    throw e;
  }
}

export async function updateEmployeeAction(id: string, _p: FormState, fd: FormData): Promise<FormState> {
  try {
    await updateEmployee(id, {
      title: String(fd.get("title") ?? ""),
      departmentId: String(fd.get("departmentId") ?? "") || null,
      managerId: String(fd.get("managerId") ?? "") || null,
      role: (String(fd.get("role") ?? "") || undefined) as "EMPLOYEE" | undefined,
    });
    revalidatePath(`/employees/${id}`);
    return { ok: true };
  } catch (e) {
    if (e instanceof EmployeeError) return { error: e.message };
    throw e;
  }
}

export async function setActiveAction(userId: string, employeeId: string, active: boolean): Promise<FormState> {
  try {
    await setActive(userId, active);
    revalidatePath(`/employees/${employeeId}`);
    revalidatePath("/employees");
    return { ok: true };
  } catch (e) {
    if (e instanceof EmployeeError) return { error: e.message };
    throw e;
  }
}

export async function resendInviteAction(userId: string): Promise<FormState> {
  try {
    const r = await resendInvite(userId);
    return r.emailed ? { ok: true, emailed: true } : { ok: Boolean(r.link), link: r.link, error: r.error, emailed: false };
  } catch (e) {
    if (e instanceof EmployeeError) return { error: e.message };
    throw e;
  }
}

export async function createDepartmentAction(_p: FormState, fd: FormData): Promise<FormState> {
  try {
    await createDepartment(String(fd.get("name") ?? ""));
    revalidatePath("/employees");
    return { ok: true };
  } catch (e) {
    if (e instanceof EmployeeError) return { error: e.message };
    throw e;
  }
}

/** Issue #18: add, replace or remove an employee's profile photo. */
export async function savePhotoAction(id: string, fd: FormData): Promise<FormState> {
  const file = fd.get("photo");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a picture first." };
  if (file.size > PHOTO_MAX_BYTES) return { error: "That picture is too large. Use one under 512 KB." };
  try {
    await saveEmployeePhoto(id, new Uint8Array(await file.arrayBuffer()));
  } catch (e) {
    if (e instanceof PhotoError) return { error: e.message };
    throw e;
  }
  revalidatePath("/employees");
  revalidatePath(`/employees/${id}`);
  return { ok: true };
}

export async function removePhotoAction(id: string): Promise<FormState> {
  try {
    await removeEmployeePhoto(id);
  } catch (e) {
    if (e instanceof PhotoError) return { error: e.message };
    throw e;
  }
  revalidatePath("/employees");
  revalidatePath(`/employees/${id}`);
  return { ok: true };
}
