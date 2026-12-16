// Issue #22: the audit log (what people did) and the logbook (how the system behaved) are one
// sidebar entry with two tabs, each saying what it is for. Their data, access and retention are unchanged.
import Link from "next/link";

const TABS = [
  { href: "/audit", label: "Audit log", hint: "Who did what in the company: sign-ins, changes, approvals." },
  { href: "/logbook", label: "Logbook", hint: "System diagnostics for support: invite delivery, sign-in, agent job and database events." },
] as const;

export function AuditTabs({ current }: { current: "/audit" | "/logbook" }) {
  const active = TABS.find((t) => t.href === current)!;
  return (
    <div className="mb-6">
      <nav aria-label="Audit and logbook" className="flex gap-1 border-b border-line">
        {TABS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-current={t.href === current ? "page" : undefined}
            className={`-mb-px border-b-2 px-3 py-2 text-[15px] transition-colors duration-fast ${t.href === current ? "border-brand font-medium text-ink" : "border-transparent text-muted hover:text-ink"}`}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      <p className="mt-3 text-muted">{active.hint}</p>
    </div>
  );
}
