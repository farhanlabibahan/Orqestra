import { agentText } from "@/lib/agent-text";
import Link from "next/link";
import { connection } from "next/server";
import { CsvImportForm } from "@/components/agents/CsvImportForm";
import { NoAccess } from "@/components/ui/NoAccess";
import { PageHeader } from "@/components/ui/PageHeader";
import { rolesFor } from "@/lib/roles";
import { IMPORT_HEADERS } from "@/server/agents/imports";
import { Forbidden, requireRole } from "@/server/guard";

export const instant = false;

export default async function ImportPage() {
  await connection();
  let locale = "en";
  try {
    locale = (await requireRole(...rolesFor("agents.manage"))).locale;
  } catch (error) {
    if (error instanceof Forbidden) return <NoAccess />;
    throw error;
  }
  const tr = (text: string, values?: Record<string, string | number>) => agentText(locale, text, values);
  return (
    <div lang={locale} className="space-y-4">
      <Link href="/agents" className="text-sm text-brand-strong underline underline-offset-4">{tr("Back to agents")}</Link>
      <PageHeader title={tr("CSV import")} description={tr("Preview employee or candidate records before importing.")} />
      <CsvImportForm locale={locale} templates={IMPORT_HEADERS} />
    </div>
  );
}
