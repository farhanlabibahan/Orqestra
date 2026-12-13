import { redirect } from "next/navigation";
import { connection } from "next/server";
import { BrandPanel, headlineSize } from "@/components/auth/BrandPanel";
import { DemoButton } from "@/components/auth/DemoButton";
import { SignInForm } from "@/components/auth/SignInForm";
import { auth } from "@/server/auth";
import { oidcButtonLabel, oidcEnabled } from "@/server/oidc";
import { getOrganisation, isSetupComplete } from "@/server/org/setup";
import { demoEnabled, setWorkspace } from "@/server/workspace";

// Sign-in (Plan 5.1). Opening it while signed out always shows the real company;
// the demo company is one click away.
// Gated on the database (first-run check), so the route is rendered per request.
export const instant = false;

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ demo?: string; error?: string }> }) {
  await connection();
  const { demo, error } = await searchParams;
  if (await auth()) redirect("/dashboard");
  setWorkspace("real");
  if (!(await isSetupComplete())) redirect("/setup");
  const org = await getOrganisation();
  const name = org?.name ?? "Orqestra";
  const brand = { name, logoUrl: org?.logoPath ? "/api/branding/logo" : undefined };

  return (
    <main className="relative flex min-h-dvh flex-col bg-surface md:grid md:grid-cols-[minmax(360px,46%)_1fr]">
      <div data-tauri-drag-region className="fixed inset-x-0 top-0 z-30 h-8" aria-hidden />

      <BrandPanel brand={brand}>
        <h2 className={`font-sans font-bold tracking-[-0.03em] ${headlineSize("Welcome back")}`}>
          Welcome
          <br />
          back
        </h2>
      </BrandPanel>

      <section className="flex flex-1 items-center justify-center px-6 py-14 md:px-16">
        <div className="rise w-full max-w-[400px]">
          <h1 className="font-display text-[40px] font-normal leading-[48px] tracking-[-0.01em] text-ink">Sign in</h1>

          <div className="mt-8">
            <SignInForm />
          </div>

          {error === "sso" ? (
            <p role="alert" className="mt-4 text-[13px] text-danger">
              Single sign-on did not work. Use your password, or ask an admin to check that your email matches your account.
            </p>
          ) : null}
          {oidcEnabled() ? (
            <a
              href="/api/auth/oidc/start"
              className="mt-4 inline-flex h-12 w-full items-center justify-center rounded-control border border-line bg-surface text-[15px] font-medium text-ink transition-colors duration-fast ease-standard hover:bg-tint"
            >
              {oidcButtonLabel()}
            </a>
          ) : null}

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
        </div>
      </section>
    </main>
  );
}
