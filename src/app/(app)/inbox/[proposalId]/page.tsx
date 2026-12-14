import { agentText } from "@/lib/agent-text";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { getMyProposalRecord } from "@/server/agents/inbox";

export const instant = false;

export default async function ProposalRecordPage({ params }: { params: Promise<{ proposalId: string }> }) {
  await connection();
  const { proposalId } = await params;
  const result = await getMyProposalRecord(proposalId);
  if (!result) notFound();
  const { proposal, record, locale } = result;
  const tr = (text: string, values?: Record<string, string | number>) => agentText(locale, text, values);
  return (
    <div lang={locale} className="space-y-4">
      <Link href="/inbox" className="text-sm text-brand-strong underline underline-offset-4">{tr("Back to Inbox")}</Link>
      <PageHeader title={record?.name ?? tr("Source record unavailable")} description={record?.context} />
      <Card>
        <p className="mb-2 text-sm text-muted">{proposal.agent.name} · {tr("Version {number}", { number: proposal.version.number })}</p>
        <h2 className="font-semibold">{proposal.title}</h2>
        <p className="mt-2">{proposal.body}</p>
      </Card>
    </div>
  );
}
