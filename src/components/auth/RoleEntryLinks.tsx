import { ArrowRight, ShieldCheck, UserRound, UsersRound } from "lucide-react";
import Link from "next/link";
import { ROLE_ENTRY } from "@/lib/role-entry";
import { ROLES } from "@/lib/roles";

const icons = { SUPER_ADMIN: ShieldCheck, ADMIN: UsersRound, EMPLOYEE: UserRound };

export function RoleEntryLinks() {
  return <ul className="grid gap-2.5">
    {ROLES.map((role) => {
      const entry = ROLE_ENTRY[role];
      const Icon = icons[role];
      return <li key={role}>
        <Link href={entry.href} aria-label={`Enter as ${entry.label}`} className="group flex min-h-16 items-center gap-3 rounded-control border border-sidebar-line bg-surface px-3 py-2.5 transition-colors duration-fast hover:border-brand/35 hover:bg-sidebar-hover focus-visible:outline-2 focus-visible:outline-brand md:min-h-[72px] md:px-4">
          <span className="grid size-9 shrink-0 place-items-center rounded-control bg-tint text-brand-strong"><Icon size={18} strokeWidth={1.7} aria-hidden /></span>
          <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-ink">{entry.label}</span><span className="block text-xs leading-5 text-sidebar-muted">{entry.description}</span></span>
          <ArrowRight size={16} strokeWidth={1.7} aria-hidden className="shrink-0 text-brand-strong" />
        </Link>
      </li>;
    })}
  </ul>;
}
