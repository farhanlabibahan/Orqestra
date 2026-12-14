"use server";

import { revalidatePath } from "next/cache";
import { Forbidden } from "@/server/guard";
import { createDepartment, DepartmentError, renameDepartment } from "@/server/hr/departments";

export type DepartmentFormState = { error?: string; success?: string; name?: string };

async function submit(form: FormData, id?: FormDataEntryValue | null): Promise<DepartmentFormState> {
  const name = form.get("name");
  try {
    if (id === undefined) await createDepartment(name);
    else await renameDepartment(id, name);
  } catch (error) {
    if (error instanceof Forbidden) return { error: "You do not have access to manage departments." };
    if (error instanceof DepartmentError) return { error: error.message, name: typeof name === "string" ? name.slice(0, 120) : "" };
    throw error;
  }
  revalidatePath("/departments");
  revalidatePath("/(app)/employees", "layout");
  return { success: id === undefined ? "Department added." : "Department renamed." };
}

export async function createDepartmentAction(_previous: DepartmentFormState, form: FormData): Promise<DepartmentFormState> {
  return submit(form);
}

export async function renameDepartmentAction(_previous: DepartmentFormState, form: FormData): Promise<DepartmentFormState> {
  return submit(form, form.get("id"));
}
