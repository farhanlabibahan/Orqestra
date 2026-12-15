import { connection } from "next/server";
import { DataRights } from "@/components/data/DataRights";
import { RunRetention } from "@/components/data/RunRetention";
import { Card } from "@/components/ui/Card";
import { NoAccess } from "@/components/ui/NoAccess";
import { PageHeader } from "@/components/ui/PageHeader";
import { fmtDateTime } from "@/lib/format";
import { RETENTION_MONTHS } from "@/lib/retention";
import { lastRetentionRun } from "@/server/rights";
import { allowed } from "@/server/page-access";

export const instant = false;

export default async function DataRightsPage() {
  await connection();
  if (!(await allowed("data.manage"))) return <NoAccess />;
  const last = await lastRetentionRun();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Data rights" description="Give a candidate a copy of their data, or anonymise it for good." />
      <Card>
        <h2 className="mb-4 text-[17px] font-semibold text-ink">Candidate data</h2>
        <DataRights />
      </Card>
      <Card>
        <h2 className="mb-2 text-[17px] font-semibold text-ink">Retention</h2>
        <p className="mb-4 max-w-[60ch] text-muted">
          Rejected and withdrawn applications are anonymised {RETENTION_MONTHS} months after their last stage change.
          Withdrawing consent schedules anonymisation after seven days. The job runs on its configured schedule.
          {last ? ` Last run ${fmtDateTime(last.at)}: looked at ${last.considered}, anonymised ${last.anonymised}.` : " It has not run yet."}
        </p>
        <RunRetention />
      </Card>
    </div>
  );
}
