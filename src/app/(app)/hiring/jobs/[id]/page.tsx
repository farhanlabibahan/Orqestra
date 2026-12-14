import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Users } from "lucide-react";
import { ApplicationForm } from "@/components/hiring/ApplicationForm";
import { JobForm } from "@/components/hiring/JobForm";
import { StageChip, JobStatusPill } from "@/components/hiring/StageChip";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { getSignedInUser } from "@/server/current-user";
import { orRedirect } from "@/server/hiring/access";
import { readNotice } from "@/server/hiring/consent";
import { formatDhaka } from "@/server/hiring/format";
import { listManagedDepartments } from "@/server/hr/departments";
import { getJob } from "@/server/hiring/jobs";

export const instant = false;

async function loadNotice(lang: "en" | "bn") {
  try {
    const n = await readNotice(lang);
    return n.version ? { version: n.version, body: n.body } : null;
  } catch {
    return null;
  }
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const job = await orRedirect(() => getJob(id));
  if (!job) notFound();
  const user = await getSignedInUser();
  const role = user?.role;
  const canEdit = role === "ADMIN" || role === "SUPER_ADMIN";
  const [en, bn] = await Promise.all([loadNotice("en"), loadNotice("bn")]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader title={job.title} />
        <JobStatusPill status={job.status} />
      </div>

      <Card>
        <h2 className="mb-4 text-[18px] font-semibold text-ink">Job details</h2>
        {canEdit ? (
          <JobForm departments={await listManagedDepartments()}
            initial={{
              id: job.id, title: job.title, department: job.department ?? "", workMode: job.workMode,
              description: job.description, criteria: job.criteria, status: job.status,
            }}
          />
        ) : (
          <ul className="list-disc space-y-1 pl-5 text-ink">
            {job.criteria.map((c) => (
              <li key={c.id}>{c.label}{c.must ? " (must have)" : ""}</li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="p-0">
        <h2 className="px-6 pt-6 text-[18px] font-semibold text-ink">Applications ({job.applications.length})</h2>
        {job.applications.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
            <Users size={28} className="text-muted" aria-hidden />
            <p className="text-ink">No applications yet.</p>
          </div>
        ) : (
          <ul className="mt-3">
            {job.applications.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 border-t border-line px-6 py-3 hover:bg-tint">
                <Link href={`/hiring/applications/${a.id}`} className="min-w-0">
                  <span className="font-medium text-ink hover:underline">{a.candidate.name}</span>
                  <span className="ml-2 text-[13px] text-muted">{a.candidate.email}</span>
                </Link>
                <span className="flex shrink-0 items-center gap-3">
                  <span className="text-[13px] text-muted">{formatDhaka(a.createdAt)}</span>
                  <StageChip stage={a.stage} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {canEdit && job.status !== "CLOSED" ? (
        <Card>
          <h2 className="mb-4 text-[18px] font-semibold text-ink">Add an application</h2>
          <ApplicationForm jobId={job.id} notice={{ en, bn }} />
        </Card>
      ) : null}
    </div>
  );
}
