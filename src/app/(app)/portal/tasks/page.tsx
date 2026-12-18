import Link from "next/link";
import { connection } from "next/server";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { db } from "@/server/db";
import { requireRole } from "@/server/guard";
import { keepAdminsOutOfPortal } from "@/server/portal-access";
import { getLocale, getT } from "@/server/i18n";
import { fmtDate } from "@/lib/format";

export const instant = false;

export default async function MyTasksPage() {
  await connection();
  const user = await requireRole();
  keepAdminsOutOfPortal(user.role);
  const [employee, t, locale] = await Promise.all([
    db.employee.findUnique({ where: { userId: user.id }, select: { id: true } }), getT(), getLocale(),
  ]);
  const tasks = employee ? await db.exitTask.findMany({
    where: { state: "OPEN", case: { state: "OPEN" }, OR: [{ ownerId: employee.id }, { successorId: employee.id }] },
    select: { id: true, caseId: true, title: true, dueOn: true },
    orderBy: [{ dueOn: "asc" }, { id: "asc" }], take: 100,
  }) : [];
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-3">
        <PageHeader title={t("nav.tasks")} />
        {user.role === "EMPLOYEE" && <Link href="/exit" className="self-center text-sm text-brand-strong underline underline-offset-4">
          {t("portal.handover_history")}
        </Link>}
      </div>
      <Card>{tasks.length ? <ul className="divide-y divide-line">
        {tasks.map((task) => <li key={task.id} className="flex items-baseline justify-between gap-3 py-3">
          <Link href={`/exit/${task.caseId}#task-${task.id}`} className="font-medium text-brand-strong hover:underline">{task.title}</Link>
          {task.dueOn ? <span className="text-sm text-muted">{fmtDate(task.dueOn.toISOString().slice(0, 10), undefined, locale)}</span> : null}
        </li>)}
      </ul> : <p className="text-muted">{t("portal.no_tasks")}</p>}</Card>
      <Link href="/portal/interviews" className="text-sm text-brand-strong underline">My interviews</Link>
    </div>
  );
}
