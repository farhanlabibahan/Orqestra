import { ArrowUpRight, CalendarDays, ClipboardList, Clock } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { PageHeader } from "@/components/ui/PageHeader";
import { getSignedInUser } from "@/server/current-user";
import { getT } from "@/server/i18n";

export const instant = false;

const tools = [
  { href: "/portal/tasks", title: "nav.tasks", description: "portal.tasks_description", icon: ClipboardList },
  { href: "/portal/attendance", title: "attendance.title", description: "portal.attendance_description", icon: Clock },
  { href: "/portal/leave", title: "leave.title", description: "portal.leave_description", icon: CalendarDays },
];

export default async function EmployeePortalPage() {
  await connection();
  if (!(await getSignedInUser())) redirect("/");
  const t = await getT();

  return (
    <>
      <PageHeader title={t("nav.employee_portal")} />
      <div className="grid gap-4 sm:grid-cols-2">
        {tools.map(({ href, title, description, icon: Icon }) => (
          <Link key={href} href={href} className="group flex gap-4 rounded-card border border-line bg-surface p-6 transition-colors hover:border-brand hover:bg-tint">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-icon bg-tint text-brand-strong">
              <Icon size={21} aria-hidden />
            </span>
            <div className="flex-1">
              <h2 className="text-[17px] font-semibold text-ink">{t(title)}</h2>
              <p className="mt-1 text-[14px] leading-5 text-muted">{t(description)}</p>
            </div>
            <ArrowUpRight size={17} aria-hidden className="shrink-0 text-muted transition-colors group-hover:text-brand-strong" />
          </Link>
        ))}
      </div>
    </>
  );
}
