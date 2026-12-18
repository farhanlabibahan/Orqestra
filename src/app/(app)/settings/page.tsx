import Link from "next/link";
import { connection } from "next/server";
import { NoAccess } from "@/components/ui/NoAccess";
import { allowed } from "@/server/page-access";
import { Holidays } from "@/components/settings/Holidays";
import { LeaveTypes } from "@/components/settings/LeaveTypes";
import { PolicyForm } from "@/components/settings/PolicyForm";
import { CompanyForm } from "@/components/settings/CompanyForm";
import { MailServerForm } from "@/components/settings/MailServerForm";
import { MailSetup } from "@/components/settings/MailSetup";
import { listOutbox, publicMailSettings } from "@/server/mail-settings";
import { resolveCompanyDomain, suggestDomainFromName } from "@/lib/company-email";
import { getCompanyProfile } from "@/server/org/profile";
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
  // Issues #26, #53: the company domain comes from the saved setting, else the company name.
  const company = platform ? await getCompanyProfile() : null;
  const emails = platform ? (await db.user.findMany({ select: { email: true } })).map((u) => u.email) : [];
  const domain = company ? resolveCompanyDomain(company, emails) : null;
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
      {platform && company ? <Card>
        <h2 className="mb-3 text-[17px] font-semibold text-ink">Company details</h2>
        <CompanyForm company={company} suggestedDomain={suggestDomainFromName(company.name)} />
      </Card> : null}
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
