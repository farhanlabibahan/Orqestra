import { redirect } from "next/navigation";
import { connection } from "next/server";
import { I18nProvider } from "@/components/i18n/I18nProvider";
import { AccountMenu } from "@/components/dashboard/AccountMenu";
import { QuickActions } from "@/components/dashboard/QuickActions";
import { Sidebar } from "@/components/layout/Sidebar";
import type { RoleName } from "@/lib/roles";
import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { asLocale } from "@/lib/i18n";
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

  const locale = asLocale(session.user.locale);

  return (
    <I18nProvider locale={locale}>
    <div lang={locale} className="flex h-dvh w-full overflow-hidden bg-bg">
      {/* Drag strip for the window title bar area (Tauri, macOS overlay). */}
      <div data-tauri-drag-region className="fixed inset-x-0 top-0 z-30 h-7" aria-hidden />
      <Sidebar brand={brand} role={session.user.role as RoleName} />
      {/* The content card: one large white surface on the grey page. */}
      <div className="relative my-2 mr-2 flex min-w-0 flex-1 flex-col overflow-hidden rounded-[24px] bg-surface shadow-[0_1px_2px_rgba(14,42,51,0.04),0_12px_40px_rgba(14,42,51,0.06)] max-md:m-0 max-md:rounded-none">
        <header data-tauri-drag-region className="flex h-12 shrink-0 items-center justify-end gap-3 px-6 pt-5">
          <AccountMenu name={user.name} email={user.email} role={session.user.role} demo={getWorkspace() === "demo"} />
        </header>
        <main className="relative flex-1 overflow-y-auto px-6 pb-28 pt-6 md:px-10">
          <div className="mx-auto w-full max-w-[1120px]">{children}</div>
        </main>
        <QuickActions />
      </div>
    </div>
    </I18nProvider>
  );
}
