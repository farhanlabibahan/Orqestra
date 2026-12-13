import { connection } from "next/server";
import { OpenCaseForm } from "@/components/exit/OpenCaseForm";
import { NoAccess } from "@/components/ui/NoAccess";
import { PageHeader } from "@/components/ui/PageHeader";
import { listLeaverCandidates } from "@/server/hr/exit";
import { allowed } from "@/server/page-access";
import { getT } from "@/server/i18n";

export const instant = false;

export default async function NewExitCasePage() {
  await connection();
  const t = await getT();
  if (!(await allowed("exit.manage"))) return <NoAccess />;
  const people = await listLeaverCandidates();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("exit.open_case")} />
      <OpenCaseForm people={people} />
    </div>
  );
}
