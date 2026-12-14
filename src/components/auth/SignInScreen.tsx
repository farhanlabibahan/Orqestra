import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { signOut } from "@/app/session-actions";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { BrandPanel, headlineSize } from "@/components/auth/BrandPanel";
import { DemoButton } from "@/components/auth/DemoButton";
import { SignInForm } from "@/components/auth/SignInForm";
import { ROLE_ENTRY } from "@/lib/role-entry";
import { homeForRole, type RoleName } from "@/lib/roles";
import { getSignedInUser } from "@/server/current-user";
import { oidcButtonLabel, oidcEnabled } from "@/server/oidc";
import { getOrganisation } from "@/server/org/setup";
import { demoEnabled } from "@/server/workspace";

// Sign-in (Plan 5.1). Opening it while signed out always shows the real company;
// the demo company is one click away.
// Gated on the database (first-run check), so the route is rendered per request.
export type SignInParams = { demo?: string; error?: string; reference?: string };

export async function SignInScreen({ searchParams, role }: { searchParams: Promise<SignInParams>; role?: RoleName }) {
  await connection();
  const { demo, error, reference } = await searchParams;
  const safeReference = typeof reference === "string" && /^LB-[a-f0-9-]{12,40}$/i.test(reference) ? reference : null;
  const user = await getSignedInUser();
  const org = await getOrganisation(user?.workspace ?? "real");
  if (!org) redirect(demo === "unavailable" ? "/setup?demo=unavailable" : "/setup");
  const entry = role ? ROLE_ENTRY[role] : undefined;
  const brand = { name: org.name, logoUrl: org.logoPath ? "/api/branding/logo" : undefined };

  return (
    <main data-role-theme={role === "SUPER_ADMIN" ? "super-admin" : undefined} className="relative flex min-h-dvh flex-col bg-surface md:grid md:grid-cols-[minmax(360px,46%)_1fr]">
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
          <Link href="/" aria-label="Back to role chooser" className="mb-4 inline-grid size-11 place-items-center rounded-control text-ink hover:bg-tint focus-visible:outline-2 focus-visible:outline-brand">
            <ArrowLeft size={22} strokeWidth={1.75} aria-hidden />
          </Link>
          <h1 className="font-display text-[40px] font-normal leading-[48px] tracking-[-0.01em] text-ink">{entry ? `${entry.label} sign in` : user ? "You’re signed in" : "Sign in"}</h1>

          {user ? <div className="mt-8 flex flex-col gap-4">
            <p className="text-muted">Signed in as {ROLE_ENTRY[user.role].label}: <span className="break-all">{user.email}</span></p>
            {role && role !== user.role ? <p className="text-sm text-muted">To sign in with a different account, log out first.</p> : null}
            <Link href={homeForRole(user.role)} className="font-medium text-brand-strong underline">Continue to workspace</Link>
            <form action={signOut}><button type="submit" className="rounded-control border border-line px-4 py-2 hover:bg-tint">Log out</button></form>
          </div> : <>
          <div className="mt-8">
            <SignInForm role={role} />
          </div>

          {error === "sso" ? (
            <p role="alert" className="mt-4 text-[13px] text-danger">
              Single sign-on did not work. Use your password, or ask an admin to check that your email matches your account.
              {safeReference ? ` Reference: ${safeReference}` : ""}
            </p>
          ) : null}
          {oidcEnabled() ? (
            <a
              href={role ? `/api/auth/oidc/start?role=${role}` : "/api/auth/oidc/start"}
              className="mt-4 inline-flex h-12 w-full items-center justify-center rounded-control border border-line bg-surface text-[15px] font-medium text-ink transition-colors duration-fast ease-standard hover:bg-tint"
            >
              {oidcButtonLabel()}
            </a>
          ) : null}

          {!entry && demoEnabled() ? (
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
          </>}
        </div>
      </section>
    </main>
  );
}
