import { redirect } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";
import { BrandPanel } from "@/components/auth/BrandPanel";
import { DemoButton } from "@/components/auth/DemoButton";
import { RoleEntryLinks } from "@/components/auth/RoleEntryLinks";
import { homeForRole } from "@/lib/roles";
import { getSignedInUser } from "@/server/current-user";
import { getOrganisation } from "@/server/org/setup";
import { demoEnabled } from "@/server/workspace";

export const instant = false;

export default async function Home() {
  await connection();
  const user = await getSignedInUser();
  if (user?.workspace === "demo") redirect(homeForRole(user.role));
  const org = await getOrganisation("real");
  if (!org) redirect("/setup");

  return (
    <main className="relative flex min-h-dvh flex-col bg-surface md:grid md:grid-cols-[minmax(320px,42%)_1fr]">
      <div data-tauri-drag-region className="fixed inset-x-0 top-0 z-30 h-8" aria-hidden />
      <BrandPanel brand={{ name: org.name, logoUrl: org.logoPath ? "/api/branding/logo" : undefined }} />
      <section aria-labelledby="role-heading" className="flex flex-1 items-center justify-center px-6 py-10 md:px-10">
        <div className="w-full max-w-[440px]">
          <h1 id="role-heading" className="mb-6 font-sans text-[30px] font-semibold leading-tight tracking-[-0.04em] text-ink md:text-[36px]">Choose a role</h1>
          <RoleEntryLinks />
          {user ? <Link href={homeForRole(user.role)} className="mt-5 inline-flex min-h-11 items-center text-sm font-medium text-brand-strong hover:underline">Continue to workspace</Link> : demoEnabled() ? <div className="mt-4"><DemoButton variant="link" /></div> : null}
        </div>
      </section>
    </main>
  );
}
