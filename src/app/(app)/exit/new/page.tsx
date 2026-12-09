import { connection } from "next/server";
import { OpenCaseForm } from "@/components/exit/OpenCaseForm";
import { NoAccess } from "@/components/ui/NoAccess";
import { PageHeader } from "@/components/ui/PageHeader";
import { listLeaverCandidates } from "@/server/hr/exit";
import { allowed } from "@/server/page-access";

export const instant = false;

export default async function NewExitCasePage() {
  await connection();
  if (!(await allowed("exit.manage"))) return <NoAccess />;
  const people = await listLeaverCandidates();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Open exit case" />
      <OpenCaseForm people={people} />
    </div>
  );
}
