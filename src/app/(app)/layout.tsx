import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AccountMenu } from "@/components/dashboard/AccountMenu";
import { Sidebar } from "@/components/layout/Sidebar";
import type { RoleName } from "@/lib/roles";
import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { getOrganisation, isSetupComplete } from "@/server/org/setup";
import { getWorkspace } from "@/server/workspace";

// Signed-in shell (design.md 6). Full window: no outer margin, no rounded frame,
// so the app fills the desktop window edge to edge. Before the company is set up,
// every page goes to /setup; without a session, to /sign-in.
// Gated on the database (first-run check), so the route is rendered per request.
export const instant = false;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await connection();
  if (!(await isSetupComplete())) redirect("/setup");
  const session = await auth();
  if (!session) redirect("/sign-in");

  const [org, user] = await Promise.all([
    getOrganisation(),
    db.user.findUnique({ where: { id: session.user.id }, select: { name: true, email: true } }),
  ]);
  if (!user) redirect("/sign-in");

  const brand = {
    name: org?.name ?? "Orqestra",
    logoUrl: org?.logoPath ? "/api/branding/logo" : undefined,
  };

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-surface">
      {/* Drag strip for the window title bar area (Tauri, macOS overlay). */}
      <div data-tauri-drag-region className="fixed inset-x-0 top-0 z-20 h-7" aria-hidden />
      <Sidebar brand={brand} role={session.user.role as RoleName} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header data-tauri-drag-region className="flex h-12 shrink-0 items-center justify-end gap-3 px-6 pt-7">
          <AccountMenu name={user.name} email={user.email} role={session.user.role} demo={getWorkspace() === "demo"} />
        </header>
        <main className="relative flex-1 overflow-y-auto px-6 pb-24 pt-4 md:px-10">
          <div className="mx-auto w-full max-w-[1120px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
