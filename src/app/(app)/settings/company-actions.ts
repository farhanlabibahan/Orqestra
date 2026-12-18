"use server";
// Super Admin edits company details and the email domain. Saving needs the person's password again.
import { revalidatePath } from "next/cache";
import { confirmPassword } from "@/server/confirm-password";
import { Forbidden } from "@/server/guard";
import { ProfileError, updateCompanyProfile } from "@/server/org/profile";

export type CompanyState = { error?: string; ok?: string };

export async function saveCompanyAction(_prev: CompanyState, form: FormData): Promise<CompanyState> {
  const check = await confirmPassword(form.get("password"));
  if (!check.ok) return { error: check.error };
  try {
    const raw = Object.fromEntries([...form.entries()].filter(([k]) => k !== "password" && !k.startsWith("$ACTION")));
    await updateCompanyProfile(raw);
    revalidatePath("/settings");
    revalidatePath("/employees/new");
    return { ok: "Company details saved." };
  } catch (error) {
    if (error instanceof Forbidden) return { error: "Only a Super Admin can change company details." };
    if (error instanceof ProfileError) return { error: error.message };
    throw error;
  }
}
