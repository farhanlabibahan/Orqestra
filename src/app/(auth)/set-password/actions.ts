"use server";
import { redirect } from "next/navigation";
import { consumeToken } from "@/server/auth-tokens";

export type SetPasswordState = { error?: string };

export async function setPassword(_prev: SetPasswordState, fd: FormData): Promise<SetPasswordState> {
  const token = String(fd.get("token") ?? "");
  const password = String(fd.get("password") ?? "");
  if (password !== String(fd.get("confirm") ?? "")) return { error: "The two passwords do not match." };
  const r = await consumeToken(token, password);
  if (!r.ok) return { error: r.error };
  redirect("/sign-in?reset=done");
}
