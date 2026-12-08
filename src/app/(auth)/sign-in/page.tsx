import { redirect } from "next/navigation";
import { connection } from "next/server";
import { DemoButton } from "@/components/auth/DemoButton";
import { SignInForm } from "@/components/auth/SignInForm";
import { auth } from "@/server/auth";
import { getOrganisation, isSetupComplete } from "@/server/org/setup";
import { demoEnabled, setWorkspace } from "@/server/workspace";

// Sign-in (Plan 5.1). Opening it while signed out always shows the real company;
// the demo company is one click away.
// Gated on the database (first-run check), so the route is rendered per request.
export const instant = false;

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  await connection();
  const { demo } = await searchParams;
  if (await auth()) redirect("/dashboard");
  setWorkspace("real");
  if (!(await isSetupComplete())) redirect("/setup");
  const org = await getOrganisation();

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-surface px-6 py-16">
      <div data-tauri-drag-region className="fixed inset-x-0 top-0 z-20 h-8" aria-hidden />
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="orb orb-a" />
        <div className="orb orb-b" />
      </div>

      <section className="rise relative z-10 w-full max-w-[400px]">
        <div className="flex items-center gap-3">
          {org?.logoPath ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src="/api/branding/logo" alt="" className="size-10 rounded-full object-cover" />
          ) : (
            <span aria-hidden className="inline-flex size-10 items-center justify-center rounded-full bg-tint text-[16px] font-semibold text-brand-strong">
              {(org?.name ?? "O").charAt(0).toUpperCase()}
            </span>
          )}
          <span className="text-[16px] font-semibold text-ink">{org?.name ?? "Orqestra"}</span>
        </div>

        <h1 className="mt-10 font-display text-[44px] font-normal leading-[52px] tracking-[-0.01em] text-ink">Welcome back</h1>

        <div className="mt-8">
          <SignInForm />
        </div>

        {demoEnabled() ? (
          <>
            <div className="my-6 flex items-center gap-4 text-[13px] text-muted">
              <span className="h-px flex-1 bg-line" />
              or
              <span className="h-px flex-1 bg-line" />
            </div>
            <DemoButton />
            {demo === "unavailable" ? (
              <p role="alert" className="mt-3 text-[13px] text-danger">
                The demo company is not set up on this computer. Run <code className="font-mono">npm run demo:setup</code> once, then try again.
              </p>
            ) : null}
          </>
        ) : null}
      </section>
    </main>
  );
}
