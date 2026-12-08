import { redirect } from "next/navigation";
import { connection } from "next/server";
import { UserRound } from "lucide-react";
import { Sidebar } from "@/components/layout/Sidebar";
import { getOrganisation, isSetupComplete } from "@/server/org/setup";

// Signed-in shell (design.md 6). Full window: no outer margin, no rounded frame,
// so the app fills the desktop window edge to edge. Until the company is set up,
// every page goes to /setup.
// Gated on the database (first-run check), so the route is rendered per request.
export const instant = false;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await connection();
  if (!(await isSetupComplete())) redirect("/setup");
  const org = await getOrganisation();

  const brand = {
    name: org?.name ?? "Orqestra",
    logoUrl: org?.logoPath ? "/api/branding/logo" : undefined,
  };

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-surface">
      {/* Drag strip for the window title bar area (Tauri, macOS overlay). */}
      <div data-tauri-drag-region className="fixed inset-x-0 top-0 z-20 h-7" aria-hidden />
      <Sidebar brand={brand} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header data-tauri-drag-region className="flex h-12 shrink-0 items-center justify-end gap-3 px-6 pt-7">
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
  );
}
