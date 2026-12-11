"use server";

import { revalidatePath } from "next/cache";
import { withdrawByToken } from "@/server/hiring/portal";

// The token is the only credential: no session is read or set.
export async function withdrawAction(token: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const r = await withdrawByToken(token);
    if (r.ok) revalidatePath(`/portal/${token}`);
    return r;
  } catch (e) {
    console.error("portal withdraw failed", e);
    return { ok: false, error: "We could not withdraw your application. Please try again." };
  }
}
