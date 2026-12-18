import { AlertTriangle, Bot, Briefcase, CalendarClock, CalendarDays, Clock, DoorOpen, Inbox, Megaphone, Settings, ShieldCheck, Users, Building2, ClipboardList, Workflow, UserRoundCheck } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import type { CSSProperties, ReactNode } from "react";
import { CountUp } from "@/components/dashboard/CountUp";
import { Greeting } from "@/components/dashboard/Greeting";
import { canSee } from "@/lib/roles";
import { getSignedInUser } from "@/server/current-user";
import { getDashboard } from "@/server/dashboard";
import { unreadAnnouncementCount } from "@/server/announcements";
import { unreadMessageCount } from "@/server/messages";
import { tasksWaitingCount } from "@/server/work-tasks";

// Gated on the database, so the route is rendered per request.
export const instant = false;

// A Metro-style start screen: flat, square, bold tiles of different sizes. Live tiles show today's
// numbers; the rest are shortcuts. Colours stay in the sky-blue family, orange only means attention.
const SKY = { deep: "#0B5566", brand: "#0A7F98", aqua: "#19B5D1", sky: "#3AA8D8", soft: "#8FD6E2", night: "#0A2530", warn: "#E8823A" };

type TileProps = { href: string; color: string; span?: string; i: number; light?: boolean; children: ReactNode; label: string; icon: ReactNode };

function Tile({ href, color, span = "", i, light, children, label, icon }: TileProps) {
  return (
    <Link href={href} aria-label={label} style={{ background: color, "--i": i } as CSSProperties}
      className={`tile group relative flex flex-col justify-between overflow-hidden p-4 ${light ? "text-ink" : "text-white"} ${span}`}>
      <span aria-hidden className="opacity-90 transition-transform duration-base ease-out-soft group-hover:scale-110">{icon}</span>
      <div className="min-w-0">{children}</div>
      <span className="mt-1 block truncate text-[14px] font-normal opacity-95">{label}</span>
    </Link>
  );
}

const Big = ({ children, size = 56 }: { children: ReactNode; size?: number }) => (
  <p className="font-sans font-light leading-none tabular-nums" style={{ fontSize: size }}>{children}</p>
);

function sentence(a: { verb: string; actor: string; meta: Record<string, unknown> }): string {
  const m = a.meta;
  switch (a.verb) {
    case "leave.requested":
      return `${a.actor} requested leave${m.days ? ` for ${m.days} days` : ""}`;
    case "leave.decided":
      return `${a.actor} ${String(m.state ?? "decided").toLowerCase()} a leave request`;
    case "application.created":
      return "A new application arrived";
    case "application.stage_changed":
      return `${a.actor} moved a candidate to ${String(m.to ?? "the next stage").toLowerCase()}`;
    case "exit.opened":
      return `${a.actor} opened an exit case${m.employee ? ` for ${m.employee}` : ""}`;
    case "organisation.setup":
      return `${a.actor} set up the company`;
    case "user.signed_in":
      return `${a.actor} signed in`;
    default:
      return `${a.actor}: ${a.verb}`;
  }
}

export default async function DashboardPage() {
  await connection();
  const user = await getSignedInUser();
  if (!user) redirect("/");
  if (user.role === "EMPLOYEE") redirect("/portal");
  const [d, unreadMessages, tasksWaiting, unreadNews] = await Promise.all([
    getDashboard(user.id), unreadMessageCount(user.id), tasksWaitingCount(user.id), unreadAnnouncementCount(user.id),
  ]);
  const first = d.me.name.split(" ")[0];
  const role = user.role;
  const pct = d.headcount ? Math.round((d.present / d.headcount) * 100) : 0;
  let n = 0;
  const next = () => n++;
  const icon = (I: typeof Users, size = 30) => <I size={size} strokeWidth={1.4} />;

  return (
    <div className="flex flex-col gap-6 pb-6">
      <Greeting name={first} dateLabel={d.todayLabel} />

      <section aria-label="Workspace" className="grid auto-rows-[132px] grid-cols-2 gap-2 sm:auto-rows-[150px] md:grid-cols-4 xl:grid-cols-6 [grid-auto-flow:dense]">
        {canSee("team_attendance", role) ? (
          <Tile href="/attendance" label="Present today" color={SKY.deep} span="col-span-2 row-span-2" i={next()} icon={icon(UserRoundCheck, 44)}>
            <Big size={96}><CountUp value={d.present} /><span className="ml-2 text-[26px]">/ {d.headcount}</span></Big>
            <div className="mt-4 h-1.5 w-full bg-white/25"><div className="grow-x h-full bg-white" style={{ width: `${pct}%` }} /></div>
            <p className="mt-2 text-[13px] opacity-80">{d.weekend ? "Weekend" : `${pct}% of the team`} · {d.averagePct}% average</p>
          </Tile>
        ) : null}

        {canSee("team_leave", role) ? (
          <Tile href="/leave/team" label="Awaiting decision" color={SKY.aqua} i={next()} icon={icon(CalendarDays)}>
            <Big><CountUp value={d.pendingCount} /></Big>
          </Tile>
        ) : null}

        <Tile href="/leave/team" label="On leave today" color={SKY.brand} i={next()} icon={icon(CalendarClock)}>
          <Big><CountUp value={d.onLeave.length} /></Big>
          {d.onLeave.length ? <p className="mt-1 truncate text-[12px] opacity-85">{d.onLeave.map((l) => l.name.split(" ")[0]).slice(0, 2).join(", ")}</p> : null}
        </Tile>

        <Tile href="/inbox" label="Messages" color="#ffffff" light i={next()} icon={<span className="text-brand-strong">{icon(Inbox)}</span>}>
          <Big><CountUp value={unreadMessages} /></Big>
        </Tile>

        <Tile href="/attendance" label="Late arrivals" color={d.late ? SKY.warn : SKY.sky} i={next()} icon={icon(d.late ? AlertTriangle : Clock)}>
          <Big><CountUp value={d.late} /></Big>
        </Tile>

        {canSee("hiring", role) ? (
          <Tile href="/hiring" label="Hiring" color="#086378" span="col-span-2" i={next()} icon={icon(Briefcase)}>
            {d.jobs.length === 0 ? <p className="text-[15px] opacity-85">No open roles</p> : (
              <ul className="space-y-0.5 text-[14px]">
                {d.jobs.slice(0, 2).map((j) => <li key={j.title} className="flex justify-between gap-3"><span className="truncate">{j.title}</span><span className="shrink-0 tabular-nums opacity-80">{j.applicants} applied</span></li>)}
              </ul>
            )}
          </Tile>
        ) : null}

        {canSee("employees", role) ? (
          <Tile href="/employees" label="Employees" color={SKY.sky} i={next()} icon={icon(Users)}>
            <Big><CountUp value={d.headcount} /></Big>
            {d.onNotice ? <p className="mt-1 text-[12px] opacity-90">{d.onNotice} on notice</p> : null}
          </Tile>
        ) : null}

        {canSee("task_monitor", role) ? (
          <Tile href="/tasks" label="Tasks" color={SKY.deep} i={next()} icon={icon(ClipboardList)}>
            <Big><CountUp value={tasksWaiting} /></Big>
            <p className="mt-1 text-[12px] opacity-85">waiting on you</p>
          </Tile>
        ) : null}

        <Tile href="/announcements" label="Announcements" color={SKY.soft} light i={next()} icon={icon(Megaphone)}>
          <Big><CountUp value={unreadNews} /></Big>
        </Tile>

        {d.activity.length ? (
          <Tile href={canSee("audit", role) ? "/logbook" : "/dashboard"} label="Recent activity" color={SKY.night} span="col-span-2 row-span-2" i={next()} icon={icon(ShieldCheck)}>
            <ul className="space-y-2 text-[14px]">
              {d.activity.slice(0, 5).map((a, k) => <li key={k} className="flex justify-between gap-3 border-t border-white/10 pt-2 first:border-t-0 first:pt-0"><span className="truncate">{sentence(a)}</span><span className="shrink-0 opacity-60">{a.ago}</span></li>)}
            </ul>
          </Tile>
        ) : null}

        {d.holidays[0] ? (
          <Tile href="/settings" label="Next holiday" color={SKY.aqua} span="col-span-2" i={next()} icon={icon(CalendarClock)}>
            <p className="font-display text-[26px] leading-tight">{d.holidays[0].name}</p>
            <p className="text-[13px] opacity-90">{d.holidays[0].date}{d.holidays[0].inDays > 0 ? ` · in ${d.holidays[0].inDays} days` : ""}</p>
          </Tile>
        ) : null}

        {([
          ["departments", "/departments", "Departments", Building2, SKY.brand],
          ["exit", "/exit", "Handovers", DoorOpen, SKY.deep],
          ["hiring", "/pipeline", "Pipeline", Workflow, SKY.sky],
          ["agents", "/agents", "Agents", Bot, SKY.brand],
          ["audit", "/logbook", "Logbook", ShieldCheck, SKY.night],
          ["settings", "/settings", "Settings", Settings, SKY.deep],
        ] as const).filter(([section]) => canSee(section, role)).map(([key, href, label, Icon, color]) => (
          <Tile key={key + href} href={href} label={label} color={color} i={next()} icon={icon(Icon, 34)}>{null}</Tile>
        ))}
      </section>
    </div>
  );
}
