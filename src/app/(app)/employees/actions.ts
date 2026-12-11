"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createDepartment, createEmployee, EmployeeError, resendInvite, setActive, updateEmployee } from "@/server/hr/employees";

export type FormState = { error?: string; link?: string; emailed?: boolean; ok?: boolean };

export async function createEmployeeAction(_p: FormState, fd: FormData): Promise<FormState> {
  const s = (k: string) => String(fd.get(k) ?? "");
  let id: string;
  try {
    const r = await createEmployee({
      name: s("name"), email: s("email"), title: s("title"), startDate: s("startDate"),
      role: s("role") as "EMPLOYEE", departmentId: s("departmentId") || undefined, managerId: s("managerId") || undefined,
    });
    id = r.id;
    revalidatePath("/employees");
    // The invite link is shown once on the detail page only when no mail server sent it.
    if (!r.emailed) return { ok: true, link: r.inviteLink, emailed: false };
  } catch (e) {
    if (e instanceof EmployeeError) return { error: e.message };
    throw e;
  }
  redirect(`/employees/${id}`);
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
    return { ok: true, link: r.emailed ? undefined : r.link, emailed: r.emailed };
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
