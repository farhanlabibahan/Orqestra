"use server";
import { redirect } from "next/navigation";
import { consumeToken, tokenEntryHref } from "@/server/auth-tokens";
import { actionIp, ipKey, tokenThrottle } from "@/server/throttle";

export type SetPasswordState = { error?: string };

export async function setPassword(_prev: SetPasswordState, fd: FormData): Promise<SetPasswordState> {
  const ip = await actionIp();
  if (!tokenThrottle.hit(ipKey(ip)).allowed) {
    return { error: "Too many attempts. Wait a few minutes and try again." };
  }
  const token = String(fd.get("token") ?? "");
  const password = String(fd.get("password") ?? "");
  if (password !== String(fd.get("confirm") ?? "")) return { error: "The two passwords do not match." };
  const r = await consumeToken(token, password);
  if (!r.ok) return { error: r.error };
  const href = await tokenEntryHref(token);
  redirect(`${href}?reset=done`);
}
