import Link from "next/link";
import { connection } from "next/server";
import { NoAccess } from "@/components/ui/NoAccess";
import { allowed } from "@/server/page-access";
import { Holidays } from "@/components/settings/Holidays";
import { LeaveTypes } from "@/components/settings/LeaveTypes";
import { PolicyForm } from "@/components/settings/PolicyForm";
import { MailServerForm } from "@/components/settings/MailServerForm";
import { MailSetup } from "@/components/settings/MailSetup";
import { listOutbox, publicMailSettings } from "@/server/mail-settings";
import { commonCompanyDomain, domainFromWebsite } from "@/lib/company-email";
import { getEnv } from "@/env";
import { db } from "@/server/db";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { listLeaveTypes } from "@/server/hr/leave";
import { getPolicyForEdit, listHolidays } from "@/server/hr/policy";

export const instant = false;

export default async function SettingsPage() {
  await connection();
  if (!(await allowed("settings.edit"))) return <NoAccess />;
  const platform = await allowed("data.manage");
  const [policy, holidays, leaveTypes] = await Promise.all([getPolicyForEdit(), listHolidays(), listLeaveTypes()]);
  // Issue #26: the company domain for the mail and DNS guide (Super Admin only).
  const domain = platform
    ? domainFromWebsite((await db.organisation.findFirst({ select: { website: true } }))?.website)
      ?? commonCompanyDomain((await db.user.findMany({ select: { email: true } })).map((u) => u.email))
    : null;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Settings" />
      <Card>
        <h2 className="mb-4 text-[17px] font-semibold text-ink">Work policy</h2>
        <PolicyForm policy={{ ...policy, aiDailyCallCap: platform ? policy.aiDailyCallCap : 0 }} showAiCap={platform} />
      </Card>
      <Card>
        <h2 className="mb-4 text-[17px] font-semibold text-ink">Holidays</h2>
        <Holidays holidays={holidays} />
      </Card>
      <Card>
        <h2 className="mb-4 text-[17px] font-semibold text-ink">Leave types</h2>
        <LeaveTypes types={leaveTypes.map((t) => ({ id: t.id, name: t.name, annualDays: t.annualDays }))} />
      </Card>
      {platform ? <Card>
        <h2 className="mb-3 text-[17px] font-semibold text-ink">Mail server</h2>
        <MailServerForm settings={publicMailSettings()} envOverride={Boolean(process.env.SMTP_URL)} outbox={listOutbox(20)} />
      </Card> : null}
      {platform ? <Card>
        <h2 className="mb-3 text-[17px] font-semibold text-ink">Company email and DNS</h2>
        <MailSetup domain={domain} mailConfigured={Boolean(getEnv().SMTP_URL) || publicMailSettings().mode === "smtp"} />
      </Card> : null}
      {platform ? <Card>
        <h2 className="mb-2 text-[17px] font-semibold text-ink">People and access</h2>
        <p className="text-ink">
          Invite, change roles and deactivate people on the <Link href="/employees" className="text-brand-strong underline underline-offset-4">Employees</Link> page. See what changed in the <Link href="/audit" className="text-brand-strong underline underline-offset-4">audit log</Link>, or handle candidate requests under <Link href="/settings/data" className="text-brand-strong underline underline-offset-4">data rights</Link>.
        </p>
      </Card> : null}
    </div>
  );
}
