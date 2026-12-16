import Link from "next/link";
import { connection } from "next/server";
import { ImportEmployees } from "@/components/data/ImportEmployees";
import { RunRetention } from "@/components/data/RunRetention";
import { ReconnectForm } from "@/app/database-unavailable/ReconnectForm";
import { Card } from "@/components/ui/Card";
import { NoAccess } from "@/components/ui/NoAccess";
import { PageHeader } from "@/components/ui/PageHeader";
import { databaseUrl, describeDatabaseUrl } from "@/server/database-config";
import { db } from "@/server/db";
import { isLocalSetup } from "@/server/office-bootstrap";
import { getWorkspace } from "@/server/workspace";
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
  const url = databaseUrl();
  const target = url ? describeDatabaseUrl(url) : null;
  const canChange = (await isLocalSetup()) && getWorkspace() === "real";
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Database operations" />
      <Card>
        <h2 className="mb-2 font-semibold text-ink">Database connection</h2>
        <p>{available ? "Available" : `Unavailable${reference ? ` · ${reference}` : ""}`}</p>
        {target ? <p className="mt-1 text-[14px] text-muted">Connected to <code className="font-mono text-ink">{target}</code> (password hidden).</p> : null}
        {/* Issue #21: change the database link. Only on the computer that runs Orqestra; a hosted server sets DATABASE_URL. */}
        {canChange ? (
          <details className="mt-4">
            <summary className="cursor-pointer text-[15px] font-medium text-brand-strong">Change database</summary>
            <p className="mt-3 max-w-[60ch] text-[14px] text-muted">Point Orqestra at another PostgreSQL database that already holds an Orqestra company (for a new, empty database, start company setup instead). Orqestra checks it, applies any pending updates and switches; you will sign in again there.</p>
            <ReconnectForm />
          </details>
        ) : (
          <p className="mt-3 text-[14px] text-muted">This server&rsquo;s database is set by its administrator (DATABASE_URL), so it can&rsquo;t be changed here.</p>
        )}
      </Card>
      <Card>
        <h2 className="mb-2 font-semibold text-ink">Export</h2>
        <p className="mb-3 text-[14px] text-muted">Everyone in the company as a spreadsheet (CSV): name, email, title, department, manager, role, start date and status. No passwords or private notes. The download is recorded in the audit log.</p>
        <a href="/api/export/employees" download className="inline-flex h-10 items-center rounded-control border border-line px-4 text-[15px] text-ink hover:bg-tint">Download employees (CSV)</a>
      </Card>
      <Card>
        <h2 className="mb-2 font-semibold text-ink">Import employees</h2>
        <ImportEmployees />
      </Card>
      <Card>
        <h2 className="mb-3 font-semibold text-ink">Data retention</h2>
        <RunRetention />
        <Link href="/settings/data" className="mt-4 inline-block text-brand-strong underline">Data exports and anonymisation</Link>
      </Card>
    </div>
  );
}
