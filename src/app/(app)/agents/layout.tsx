import type { ReactNode } from "react";
import { connection } from "next/server";
import { NoAccess } from "@/components/ui/NoAccess";
import { allowed } from "@/server/page-access";

export default async function AgentLayout({ children }: { children: ReactNode }) {
  await connection();
  if (!(await allowed("agents.manage"))) return <NoAccess />;
  return children;
}
