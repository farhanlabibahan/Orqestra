import { Sidebar } from "@/components/layout/Sidebar";
import { UserRound } from "lucide-react";

// Signed-in shell (design.md 6): sidebar at left, one large white card with
// 28 px radius on the grey page, a header row with the account circle at right.
// Phase 0: no session yet, so the sidebar shows every item (role undefined).
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-dvh p-0 md:p-4">
      <div className="relative flex h-full w-full overflow-hidden bg-surface md:rounded-frame md:border md:border-line">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-14 shrink-0 items-center justify-end gap-3 px-6">
            <span
              aria-label="Account (sign-in arrives in Phase 1)"
              className="inline-flex size-9 items-center justify-center rounded-full bg-tint text-brand-strong"
            >
              <UserRound size={18} aria-hidden />
            </span>
          </header>
          <main className="relative flex-1 overflow-y-auto px-6 pb-24 pt-2 md:px-10">
            <div className="mx-auto w-full max-w-[1120px]">{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
}
