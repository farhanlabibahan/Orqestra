import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ScorecardForm } from "@/components/hiring/ScorecardForm";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { getAssignedInterview } from "@/server/hiring/assigned-interviews";
import { formatDhaka } from "@/server/hiring/format";
import { MODE_LABEL } from "@/server/hiring/interviews";
import { RATING_LABEL, RECOMMENDATION_LABEL } from "@/server/hiring/scorecards";

export const instant = false;

export default async function InterviewPage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const result = await getAssignedInterview(id);
  if (!result) notFound();
  const { interview, criteria, submitted } = result;
  return <div className="space-y-6">
    <Link href="/portal/interviews" className="text-sm text-brand-strong underline">My interviews</Link>
    <PageHeader title={interview.application.candidate.name} />
    <Card><div className="space-y-2">
      <p>{interview.application.job.title}</p>
      <p>{formatDhaka(interview.scheduledAt, true)} (Dhaka) · {MODE_LABEL[interview.mode as keyof typeof MODE_LABEL] ?? interview.mode}</p>
      {interview.meetingDetails ? <p className="whitespace-pre-wrap break-words">Meeting details: {interview.meetingDetails}</p> : null}
      <a className="text-brand-strong underline" href={`/api/interviews/${id}/ics`}>Add to calendar (.ics)</a>
    </div></Card>
    <Card><div className="space-y-4">
      <h2 className="text-lg font-semibold">Your scorecard</h2>
      {!submitted ? <p className="text-sm text-muted">After the interview, return here to submit your feedback. One scorecard is allowed per application.</p> : null}
      {submitted ? <p>Scorecard submitted.</p> : criteria.length ?
        <ScorecardForm applicationId={interview.application.id} criteria={criteria} ratingLabels={RATING_LABEL} recommendationLabels={RECOMMENDATION_LABEL} /> :
        <p>No criteria are available for this job.</p>}
    </div></Card>
  </div>;
}
