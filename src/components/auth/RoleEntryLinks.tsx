import { ArrowUpRight, ShieldCheck, UserRound, UsersRound } from "lucide-react";
import Link from "next/link";
import { ROLE_ENTRY } from "@/lib/role-entry";
import { ROLES } from "@/lib/roles";

const icons = { SUPER_ADMIN: ShieldCheck, ADMIN: UsersRound, EMPLOYEE: UserRound };

export function RoleEntryLinks() {
  return (
    <ul className="grid w-full gap-2 text-left">
      {ROLES.map((role) => {
        const entry = ROLE_ENTRY[role];
        const Icon = icons[role];
        return (
          <li key={role}>
            <Link href={entry.href} aria-label={`Enter as ${entry.label}`}
              className="group flex min-h-[88px] items-center gap-4 rounded-xl bg-[#f3f7f7] px-4 text-ink transition-colors duration-fast hover:bg-[#e4f1f2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none sm:px-5">
              <span className="grid size-14 shrink-0 place-items-center rounded-lg bg-white text-brand-strong">
                <Icon size={30} strokeWidth={1.6} aria-hidden />
              </span>
              <span className="min-w-0 flex-1 text-[18px] font-semibold leading-6">{entry.label}</span>
              <ArrowUpRight size={20} strokeWidth={1.6} aria-hidden className="shrink-0 text-brand-strong" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
