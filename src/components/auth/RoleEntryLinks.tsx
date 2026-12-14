import { ChevronRight, ShieldCheck, UserRound, UsersRound } from "lucide-react";
import Link from "next/link";
import { ROLE_ENTRY } from "@/lib/role-entry";
import { ROLES } from "@/lib/roles";

const icons = { SUPER_ADMIN: ShieldCheck, ADMIN: UsersRound, EMPLOYEE: UserRound };

export function RoleEntryLinks() {
  return <ul className="divide-y divide-line border-y border-line">
    {ROLES.map((role) => {
      const entry = ROLE_ENTRY[role];
      const Icon = icons[role];
      return <li key={role}>
        <Link href={entry.href} aria-label={`Enter as ${entry.label}`} className="group flex min-h-[76px] items-center gap-4 px-3 transition-colors duration-fast hover:bg-tint focus-visible:bg-tint focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none md:px-4">
          <Icon size={36} strokeWidth={1.55} aria-hidden className="shrink-0 text-brand-strong" />
          <span className="min-w-0 flex-1 text-base font-semibold text-ink">{entry.label}</span>
          <ChevronRight size={20} strokeWidth={1.75} aria-hidden className="shrink-0 text-muted group-hover:text-brand-strong group-focus-visible:text-brand-strong" />
        </Link>
      </li>;
    })}
  </ul>;
}
