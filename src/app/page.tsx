import { redirect } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";
import { BrandPanel, headlineSize } from "@/components/auth/BrandPanel";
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
    <main className="relative flex min-h-dvh flex-col bg-surface md:grid md:grid-cols-[minmax(360px,46%)_1fr]">
      <div data-tauri-drag-region className="fixed inset-x-0 top-0 z-30 h-8" aria-hidden />
      <BrandPanel brand={{ name: org.name, logoUrl: org.logoPath ? "/api/branding/logo" : undefined }}>
        <p className={`font-sans font-bold tracking-[-0.03em] ${headlineSize("Welcome")}`}>Welcome</p>
      </BrandPanel>
      <section className="flex flex-1 items-center justify-center px-6 py-10 md:px-12">
        <div className="rise w-full max-w-[430px]">
          <h1 className="font-display text-[36px] leading-tight text-ink">Choose your entrance</h1>
          <p className="mb-6 mt-2 text-sm text-muted">Select the role assigned to your company account.</p>
          <RoleEntryLinks />
          {user ? <Link href={homeForRole(user.role)} className="mt-5 inline-block text-sm font-medium text-brand-strong hover:underline">Continue to workspace</Link> : demoEnabled() ? <div className="mt-5"><DemoButton variant="link" /></div> : null}
        </div>
      </section>
    </main>
  );
}
