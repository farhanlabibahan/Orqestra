"use client";
// "Explore the demo company": one click, no password. Used on sign-in and on the welcome screen.
// DemoRoleButtons (issue #5) opens the same demo company as a Super Admin, an HR Admin or an Employee.
import { Play } from "lucide-react";
import { useFormStatus } from "react-dom";
import { enterDemo } from "@/app/session-actions";
import type { RoleName } from "@/lib/roles";

type Variant = "outline" | "link" | "chip";

function Inner({ variant, label, ariaLabel }: { variant: Variant; label: string; ariaLabel?: string }) {
  const { pending } = useFormStatus();
  const base = "inline-flex items-center justify-center gap-2 transition-all duration-fast ease-standard active:scale-[0.98] disabled:opacity-60";
  const styles =
    variant === "outline"
      ? "h-12 w-full rounded-control border border-line bg-surface px-5 text-[15px] font-medium text-ink hover:border-muted/50 hover:bg-tint"
      : variant === "chip"
        ? "h-11 w-full whitespace-nowrap rounded-control border border-line bg-surface px-3 text-[14px] font-medium text-ink hover:border-muted/50 hover:bg-tint"
        : "h-9 rounded-control px-3 text-[14px] text-muted hover:text-ink";
  return (
    <button type="submit" disabled={pending} aria-label={pending ? undefined : ariaLabel} className={`${base} ${styles}`}>
      {pending ? <span className="spinner-dark" aria-hidden /> : <Play size={15} aria-hidden />}
      {pending ? "Opening the demo" : label}
    </button>
  );
}

export function DemoButton({ variant = "outline", role = "SUPER_ADMIN", label = "Explore the demo company", ariaLabel }: { variant?: Variant; role?: RoleName; label?: string; ariaLabel?: string }) {
  return (
    <form action={enterDemo.bind(null, role)}>
      <Inner variant={variant} label={label} ariaLabel={ariaLabel} />
    </form>
  );
}

const DEMO_ROLES: { role: RoleName; label: string }[] = [
  { role: "SUPER_ADMIN", label: "Super Admin" },
  { role: "ADMIN", label: "HR Admin" },
  { role: "EMPLOYEE", label: "Employee" },
];

/** One demo entrance per role, so each side of the app can be shown without a password. */
export function DemoRoleButtons() {
  return (
    <div className="w-full">
      <p className="mb-2 text-[13px] text-muted">Explore the demo company as</p>
      <div className="grid gap-2 sm:grid-cols-3">
        {DEMO_ROLES.map((d) => (
          <DemoButton key={d.role} variant="chip" role={d.role} label={d.label} ariaLabel={`Demo ${d.label}`} />
        ))}
      </div>
    </div>
  );
}
