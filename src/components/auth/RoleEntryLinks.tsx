import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { ROLE_ENTRY } from "@/lib/role-entry";
import { ROLES } from "@/lib/roles";

// Three plain rows, no cards: a name and an arrow, separated by hairlines.
export function RoleEntryLinks() {
  return (
    <ul className="w-full divide-y divide-line border-y border-line text-left">
      {ROLES.map((role) => {
        const entry = ROLE_ENTRY[role];
        return (
          <li key={role}>
            <Link href={entry.href} aria-label={`Enter as ${entry.label}`}
              className="group flex h-16 items-center justify-between font-display text-[22px] text-ink transition-[padding,color] duration-base ease-out-soft hover:pl-3 hover:text-brand-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none">
              {entry.label}
              <ArrowRight size={18} strokeWidth={1.5} aria-hidden className="text-muted transition-transform duration-base ease-out-soft group-hover:translate-x-1 group-hover:text-brand-strong" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
