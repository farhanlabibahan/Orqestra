import Link from "next/link";
import { connection } from "next/server";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { listAssignedInterviews } from "@/server/hiring/assigned-interviews";
import { formatDhaka } from "@/server/hiring/format";

export const instant = false;

export default async function InterviewsPage() {
  await connection();
  const interviews = await listAssignedInterviews();
  return <div className="space-y-6">
    <PageHeader title="My interviews" />
    <Card>{interviews.length ? <ul className="divide-y divide-line">
      {interviews.map((interview) => <li key={interview.id} className="py-3">
        <Link className="text-brand-strong underline" href={`/portal/interviews/${interview.id}`}>
          {interview.application.candidate.name} — {interview.application.job.title}
        </Link>
        <p className="text-sm text-muted">{formatDhaka(interview.scheduledAt, true)} (Dhaka)</p>
      </li>)}
    </ul> : <p className="text-muted">No interviews assigned.</p>}</Card>
  </div>;
}
