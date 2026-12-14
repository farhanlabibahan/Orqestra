import { connection } from "next/server";
import { NoAccess } from "@/components/ui/NoAccess";
import { ComingSoon } from "@/components/ui/PageHeader";
import { allowed } from "@/server/page-access";

export const instant = false;

export default async function Page() {
  await connection();
  if (!(await allowed("attendance.view_team"))) return <NoAccess />;
  return <ComingSoon title="Reports" module="M11" phase="Phase 1" />;
}
