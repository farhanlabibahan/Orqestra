"use client";
// Floating pill of quick actions (design.md 6, item 4): bottom centre of the content card,
// icon buttons plus one dark rounded-square primary button. Owner: Person A.
import { ArrowRight, Briefcase, CalendarDays, Clock, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PillToolbar } from "@/components/ui/PillToolbar";
import { can, canSee, type RoleName } from "@/lib/roles";

const ACTIONS = [
  { href: "/attendance", label: "Team attendance", section: "team_attendance", icon: Clock },
  { href: "/leave/team", label: "Team leave", section: "team_leave", icon: CalendarDays },
  { href: "/employees", label: "People", section: "employees", icon: Users },
  { href: "/hiring", label: "Hiring", section: "hiring", icon: Briefcase },
] as const;

export function QuickActions({ role }: { role: RoleName }) {
  const pathname = usePathname();
  if (role === "EMPLOYEE" || pathname === "/portal" || pathname.startsWith("/portal/")) return null;
  const actions = ACTIONS.filter(({ section }) => canSee(section, role));
  const canAdd = can("employees.manage", role);
  return (
    <PillToolbar label="Quick actions">
      {actions.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-label={label}
          title={label}
          className="inline-flex size-10 items-center justify-center rounded-full text-ink/70 transition-all duration-fast ease-standard hover:-translate-y-0.5 hover:bg-tint hover:text-brand-strong"
        >
          <Icon size={19} strokeWidth={1.75} aria-hidden />
        </Link>
      ))}
      {canAdd ? (
        <>
          <span aria-hidden className="mx-1 h-6 w-px bg-line" />
          <Link
            href="/employees/new"
            aria-label="Add a person"
            title="Add a person"
            className="inline-flex size-11 items-center justify-center rounded-[14px] bg-action text-on-action shadow-[0_8px_18px_rgba(14,42,51,0.25)] transition-all duration-fast ease-standard hover:-translate-y-0.5 hover:bg-action-hover active:scale-95"
          >
            <ArrowRight size={19} aria-hidden />
          </Link>
        </>
      ) : null}
    </PillToolbar>
  );
}
