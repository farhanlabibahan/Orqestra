import Link from "next/link";
import { connection } from "next/server";
import { RunRetention } from "@/components/data/RunRetention";
import { Card } from "@/components/ui/Card";
import { NoAccess } from "@/components/ui/NoAccess";
import { PageHeader } from "@/components/ui/PageHeader";
import { db } from "@/server/db";
import { allowed } from "@/server/page-access";
import { recordLogbookEvent } from "@/server/platform/logbook";

export const instant = false;

export default async function DatabaseSettingsPage() {
  await connection();
  if (!(await allowed("data.manage"))) return <NoAccess />;
  let available = false;
  let reference: string | null = null;
  try {
    await db.$queryRaw`SELECT 1`;
    available = true;
  } catch {
    reference = await recordLogbookEvent("database.operation_failed");
  }
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Database operations" />
      <Card>
        <h2 className="mb-2 font-semibold text-ink">Database connection</h2>
        <p>{available ? "Available" : `Unavailable${reference ? ` · ${reference}` : ""}`}</p>
      </Card>
      <Card>
        <h2 className="mb-3 font-semibold text-ink">Data retention</h2>
        <RunRetention />
        <Link href="/settings/data" className="mt-4 inline-block text-brand-strong underline">Data exports and anonymisation</Link>
      </Card>
    </div>
  );
}
