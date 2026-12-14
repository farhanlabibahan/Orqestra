import { redirect } from "next/navigation";
import { connection } from "next/server";
import { can } from "@/lib/roles";
import { getSignedInUser } from "@/server/current-user";

export const instant = false;

export default async function LeavePage() {
  await connection();
  const user = await getSignedInUser();
  if (!user) redirect("/");
  redirect(can("leave.decide", user.role) ? "/leave/team" : "/portal/leave");
}
