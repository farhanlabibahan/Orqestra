import { ArrowRight, ShieldCheck, UserRound, UsersRound } from "lucide-react";
import Link from "next/link";
import { ROLE_ENTRY } from "@/lib/role-entry";
import { ROLES } from "@/lib/roles";

const icons = { SUPER_ADMIN: ShieldCheck, ADMIN: UsersRound, EMPLOYEE: UserRound };

// Plain rows separated by hairlines. Each starts with a bare icon, well spaced from the name.
export function RoleEntryLinks() {
  return (
    <ul className="w-full divide-y divide-line border-y border-line text-left">
      {ROLES.map((role) => {
        const entry = ROLE_ENTRY[role];
        const Icon = icons[role];
        return (
          <li key={role}>
            <Link href={entry.href} aria-label={`Enter as ${entry.label}`}
              className="group flex h-[76px] items-center gap-7 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
              <span aria-hidden className="grid size-8 shrink-0 place-items-center text-brand-strong transition-transform duration-base ease-out-soft group-hover:scale-110 motion-reduce:transition-none">
                <Icon size={28} strokeWidth={1.4} />
              </span>
              <span className="min-w-0 flex-1 font-display text-[22px] transition-transform duration-base ease-out-soft group-hover:translate-x-0.5 motion-reduce:transition-none">{entry.label}</span>
              <ArrowRight size={18} strokeWidth={1.5} aria-hidden className="text-muted transition-transform duration-base ease-out-soft group-hover:translate-x-1 group-hover:text-brand-strong motion-reduce:transition-none" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
