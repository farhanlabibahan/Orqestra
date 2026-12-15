"use server";
// Switches the signed-in person's language: saved on their account and applied to the current session.
import { revalidatePath } from "next/cache";
import { asLocale } from "@/lib/i18n";
import { db } from "@/server/db";
import { requireRole } from "@/server/guard";
import { updateSessionLocale } from "@/server/session";

export async function setLocaleAction(value: string): Promise<void> {
  const actor = await requireRole();
  const locale = asLocale(value);
  await db.user.update({ where: { id: actor.id }, data: { locale } });
  await updateSessionLocale(locale);
  revalidatePath("/", "layout");
}
