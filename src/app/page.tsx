import { redirect } from "next/navigation";
import { connection } from "next/server";
import { homeForRole } from "@/lib/roles";
import { getSignedInUser } from "@/server/current-user";
import { isSetupComplete } from "@/server/org/setup";

export const instant = false;

export default async function Home() {
  await connection();
  const user = await getSignedInUser();
  if (user?.workspace === "demo") redirect(homeForRole(user.role));
  if (!(await isSetupComplete())) redirect("/setup");
  redirect(user ? homeForRole(user.role) : "/sign-in");
}
