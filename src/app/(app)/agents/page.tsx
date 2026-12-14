import Link from "next/link";
import { connection } from "next/server";
import { Card } from "@/components/ui/Card";
import { NoAccess } from "@/components/ui/NoAccess";
import { PageHeader } from "@/components/ui/PageHeader";
import { db } from "@/server/db";
import { allowed } from "@/server/page-access";

export const instant = false;

export default async function Page() {
  await connection();
  if (!(await allowed("agents.manage"))) return <NoAccess />;
  const agents = await db.agentDefinition.findMany({ orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 50, select: { id: true, name: true, status: true } });
  return <div className="grid gap-5">
    <PageHeader title="Agents" />
    <Card>
      <Link href="/agents/studio" className="inline-flex rounded-control bg-action px-4 py-2.5 font-medium text-on-action">Open Agent Studio</Link>
      <p className="mt-3 text-sm text-muted">Drafts do not run automatically.</p>
      {agents.length ? <ul className="mt-4 divide-y divide-line">
        {agents.map((agent) => <li key={agent.id} className="flex justify-between gap-3 py-3"><span>{agent.name}</span><span className="text-sm text-muted">{agent.status}</span></li>)}
      </ul> : <p className="mt-4 text-muted">No agents yet.</p>}
    </Card>
  </div>;
}
