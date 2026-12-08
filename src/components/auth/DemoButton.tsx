"use client";
// "Explore the demo company": one click, no password. Used on sign-in and on the welcome screen.
import { Play } from "lucide-react";
import { useFormStatus } from "react-dom";
import { enterDemo } from "@/app/session-actions";

function Inner({ variant }: { variant: "outline" | "link" }) {
  const { pending } = useFormStatus();
  const base = "inline-flex items-center justify-center gap-2 transition-all duration-fast ease-standard active:scale-[0.98] disabled:opacity-60";
  const styles =
    variant === "outline"
      ? "h-12 w-full rounded-control border border-line bg-surface px-5 text-[15px] font-medium text-ink hover:border-muted/50 hover:bg-tint"
      : "h-9 rounded-control px-3 text-[14px] text-muted hover:text-ink";
  return (
    <button type="submit" disabled={pending} className={`${base} ${styles}`}>
      {pending ? <span className="spinner-dark" aria-hidden /> : <Play size={15} aria-hidden />}
      {pending ? "Opening the demo" : "Explore the demo company"}
    </button>
  );
}

export function DemoButton({ variant = "outline" }: { variant?: "outline" | "link" }) {
  return (
    <form action={enterDemo}>
      <Inner variant={variant} />
    </form>
  );
}
