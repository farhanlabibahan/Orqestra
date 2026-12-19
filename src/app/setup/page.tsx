import { isLocalSetup } from "@/server/office-bootstrap";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isSetupComplete } from "@/server/org/setup";
import { demoEnabled } from "@/server/workspace";
import { SetupFlow } from "./SetupFlow";
import { staffEntry } from "@/lib/site-hosts";

// /setup (Plan 5.1): the first thing a new installation shows. Once the
// Organisation exists, this route goes to the role chooser.
// Gated on the database (first-run check), so the route is rendered per request.
export const instant = false;

export default async function SetupPage({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  await connection();
  if (await isSetupComplete()) redirect(staffEntry());
  const { demo } = await searchParams;
  return <SetupFlow localDatabase={await isLocalSetup()} demo={demoEnabled()} demoUnavailable={demo === "unavailable"} />;
}
