import { ArrowRight, CalendarDays, ClipboardList, Clock, Inbox } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { CheckInPanel } from "@/components/attendance/CheckInPanel";
import { fmtDate } from "@/lib/format";
import { getSignedInUser } from "@/server/current-user";
import { keepAdminsOutOfPortal } from "@/server/portal-access";
import { getMyToday } from "@/server/hr/attendance";
import { getPolicy } from "@/server/hr/policy";
import { getLocale, getT } from "@/server/i18n";

export const instant = false;

const shortcuts = [
  { href: "/portal/tasks", label: "nav.tasks", icon: ClipboardList },
  { href: "/inbox", label: "nav.inbox", icon: Inbox },
  { href: "/portal/leave#request-leave", label: "leave.request_title", icon: CalendarDays, needsEmployee: true },
];

export default async function EmployeePortalPage() {
  await connection();
  const user = await getSignedInUser();
  if (!user) redirect("/");
  keepAdminsOutOfPortal(user.role);
  const [t, locale, [today, policy]] = await Promise.all([
    getT(), getLocale(),
    user.employee ? Promise.all([getMyToday(), getPolicy()]) : [null, null] as const,
  ]);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-line pb-5">
        <h1 className="text-[30px] font-semibold leading-tight tracking-tight text-ink sm:text-[36px]">{t("nav.employee_portal")}</h1>
        <p className="min-w-0 break-words text-[15px] text-muted">{user.name}</p>
      </header>

      <div className="grid items-start gap-7 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section aria-labelledby="portal-today" className="min-w-0 border border-line">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-tint px-5 py-4 sm:px-6">
            <h2 id="portal-today" className="flex items-center gap-2.5 text-[19px] font-semibold text-ink">
              <Clock size={19} strokeWidth={1.65} className="shrink-0 text-brand-strong" aria-hidden />
              {t("portal.today_attendance")}
            </h2>
            {today && <time className="text-sm text-brand-strong" dateTime={today.date}>{fmtDate(today.date, "UTC", locale)}</time>}
          </div>
          <div className="px-5 py-5 sm:px-6 sm:py-6">
            {today && policy ? <CheckInPanel today={today} tz={policy.timezone} /> : <p className="text-ink">{t("attendance.no_record")}</p>}
          </div>
          {today && <Link href="/portal/attendance" className="flex min-h-12 items-center justify-between gap-3 border-t border-line px-5 text-sm text-brand-strong hover:bg-tint focus-visible:-outline-offset-2 sm:px-6">
            {t("portal.attendance_history")} <ArrowRight size={16} aria-hidden />
          </Link>}
        </section>

        <section aria-labelledby="portal-shortcuts" className="min-w-0">
          <h2 id="portal-shortcuts" className="border-b border-line pb-3 text-[19px] font-semibold text-ink">{t("portal.quick_links")}</h2>
          <ul className="divide-y divide-line border-b border-line">
            {shortcuts.filter((link) => !link.needsEmployee || user.employee).map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link href={href} className="flex min-h-12 items-center gap-3 px-1 text-[15px] text-ink transition-colors hover:bg-tint focus-visible:-outline-offset-2">
                  <Icon size={18} strokeWidth={1.65} className="shrink-0 text-brand-strong" aria-hidden />
                  <span className="min-w-0 flex-1">{t(label)}</span>
                  <ArrowRight size={16} className="shrink-0 text-muted" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
