// Icon button: 40 by 40, chip fill, 12 px radius; a visible label or tooltip is
// required (design.md principle 3). Owner: Person A.
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string; // shown as tooltip and read by screen readers
  icon: ReactNode;
};

export function IconButton({ label, icon, className = "", ...rest }: Props) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex size-10 items-center justify-center rounded-icon bg-chip text-ink transition-colors duration-fast ease-standard hover:bg-tint ${className}`}
      {...rest}
    >
      {icon}
    </button>
  );
}
