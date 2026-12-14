import { redirect } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";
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
    <main className="relative grid min-h-dvh place-items-center bg-surface px-5 py-10 sm:px-8">
      <div data-tauri-drag-region className="fixed inset-x-0 top-0 z-30 h-8" aria-hidden />
      <section aria-labelledby="role-heading" className="w-full max-w-[440px]">
        <div className="mb-7 flex min-w-0 items-center gap-2.5 text-sm font-medium text-ink">
          {org.logoPath ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src="/api/branding/logo" alt="" className="size-8 shrink-0 rounded-full object-cover" />
          ) : <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-action text-on-action">{org.name.charAt(0).toUpperCase()}</span>}
          <span className="min-w-0 break-words">{org.name}</span>
        </div>
        <h1 id="role-heading" className="mb-6 font-sans text-[30px] font-semibold leading-tight tracking-[-0.04em] text-ink md:text-[36px]">Choose a role</h1>
        <RoleEntryLinks />
        {user ? <Link href={homeForRole(user.role)} className="mt-5 inline-flex min-h-11 items-center text-sm font-medium text-brand-strong hover:underline">Continue to workspace</Link> : demoEnabled() ? <div className="mt-4"><DemoButton variant="link" /></div> : null}
      </section>
    </main>
  );
}
