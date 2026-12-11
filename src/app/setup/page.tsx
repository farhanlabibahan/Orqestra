import { notFound } from "next/navigation";
import { connection } from "next/server";
import { isSetupComplete } from "@/server/org/setup";
import { demoEnabled } from "@/server/workspace";
import { SetupFlow } from "./SetupFlow";

// /setup (Plan 5.1): the first thing a new installation shows. Once the
// Organisation exists, this route returns 404.
// Gated on the database (first-run check), so the route is rendered per request.
export const instant = false;

export default async function SetupPage() {
  await connection();
  if (await isSetupComplete()) notFound();
  return <SetupFlow demo={demoEnabled()} />;
}
