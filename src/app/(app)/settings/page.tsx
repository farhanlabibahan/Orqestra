import Link from "next/link";
import { connection } from "next/server";
import { NoAccess } from "@/components/ui/NoAccess";
import { allowed } from "@/server/page-access";
import { Holidays } from "@/components/settings/Holidays";
import { PolicyForm } from "@/components/settings/PolicyForm";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { getPolicyForEdit, listHolidays } from "@/server/hr/policy";

export const instant = false;

export default async function SettingsPage() {
  await connection();
  if (!(await allowed("settings.edit"))) return <NoAccess />;
  const [policy, holidays] = await Promise.all([getPolicyForEdit(), listHolidays()]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Settings" />
      <Card>
        <h2 className="mb-4 text-[17px] font-semibold text-ink">Work policy</h2>
        <PolicyForm policy={policy} />
      </Card>
      <Card>
        <h2 className="mb-4 text-[17px] font-semibold text-ink">Holidays</h2>
        <Holidays holidays={holidays} />
      </Card>
      <Card>
        <h2 className="mb-2 text-[17px] font-semibold text-ink">People and access</h2>
        <p className="text-ink">
          Invite, change roles and deactivate people on the <Link href="/employees" className="text-brand-strong underline underline-offset-4">Employees</Link> page. See what changed in the <Link href="/audit" className="text-brand-strong underline underline-offset-4">audit log</Link>.
        </p>
      </Card>
    </div>
  );
}
