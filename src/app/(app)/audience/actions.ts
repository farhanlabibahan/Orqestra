"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { updateAudienceMember } from "@/server/hiring/audience";

export async function saveContact(id: string, form: FormData) {
  if (typeof id !== "string" || !id.trim()) redirect("/audience");
  const ok = await updateAudienceMember(id, { name: form.get("name"), phone: form.get("phone") });
  const path = `/audience/${encodeURIComponent(id)}`;
  if (!ok) redirect(`${path}?edit=1&error=1`);
  revalidatePath("/audience", "layout");
  redirect(path);
}
