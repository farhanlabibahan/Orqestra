// Card (design.md section 8): white, 1 px line, 20 px radius, 24 px padding. Owner: Person A.
import type { ReactNode } from "react";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-card border border-line bg-surface p-6 ${className}`}>{children}</section>;
}
