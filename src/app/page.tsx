import { redirect } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";
import { BrandPanel } from "@/components/auth/BrandPanel";
import { DemoRoleButtons } from "@/components/auth/DemoButton";
import { RoleEntryLinks } from "@/components/auth/RoleEntryLinks";
import { homeForRole } from "@/lib/roles";
import { leaveCompany } from "@/app/session-actions";
import { isLocalSetup } from "@/server/office-bootstrap";
import { getSignedInUser } from "@/server/current-user";
import { getOrganisation } from "@/server/org/setup";
import { demoEnabled } from "@/server/workspace";

export const instant = false;

export default async function Home({ searchParams }: { searchParams: Promise<{ demo?: string; error?: string; reference?: string }> }) {
  await connection();
  const { demo, error, reference } = await searchParams;
  const safeReference = typeof reference === "string" && /^LB-[a-f0-9-]{12,40}$/i.test(reference) ? reference : null;
  const user = await getSignedInUser();
  if (user?.workspace === "demo") redirect(homeForRole(user.role));
  const local = await isLocalSetup();
  const org = await getOrganisation("real");
  if (!org) redirect("/setup");

  return (
    <main className="relative flex min-h-dvh flex-col bg-surface md:grid md:grid-cols-[minmax(320px,42%)_1fr]">
      <div data-tauri-drag-region className="fixed inset-x-0 top-0 z-30 h-8" aria-hidden />
      <BrandPanel brand={{ name: org.name, logoUrl: org.logoPath ? "/api/branding/logo" : undefined }} />
      <section aria-labelledby="role-heading" className="flex flex-1 items-center justify-center px-6 py-10 md:px-10">
        <div className="w-full max-w-[440px]">
        <h1 id="role-heading" className="mb-8 font-display text-[34px] font-normal leading-tight tracking-[-0.015em] text-ink md:text-[40px]">
          Choose a role
        </h1>
        <RoleEntryLinks />
        {error === "sso" ? (
          <p role="alert" className="mt-3 text-[13px] text-danger">
            Single sign-on did not work. Choose your role entrance and try again.
            {safeReference ? ` Reference: ${safeReference}` : ""}
          </p>
        ) : null}
        <div className="mt-4 flex flex-col items-start gap-2">
          {user ? (
            <Link href={homeForRole(user.role)} className="inline-flex min-h-11 items-center text-sm font-medium text-brand-strong hover:underline">
              Continue to workspace
            </Link>
          ) : demoEnabled() ? (
            <DemoRoleButtons />
          ) : null}
          {demo === "unavailable" ? (
            <p role="alert" className="text-[13px] text-danger">
              The demo company is not set up on this computer. Run <code className="font-mono">npm run demo:setup</code> once, then try again.
            </p>
          ) : null}
        </div>
        {local ? (
          <form action={leaveCompany} className="mt-6 border-t border-line pt-4">
            <p className="text-[13px] text-muted">Not {org.name}? Disconnect this computer from it, then set up or reconnect another company. Nothing is deleted.</p>
            <button type="submit" className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-brand-strong hover:underline">Switch company</button>
          </form>
        ) : null}
        </div>
      </section>
    </main>
  );
}
