import { notFound } from "next/navigation";
import { connection } from "next/server";
import { isSetupComplete } from "@/server/org/setup";
import { SetupForm } from "./SetupForm";

// /setup (Plan 5.1): the first thing a new installation shows. Once the
// Organisation exists, this route returns 404.
// Gated on the database (first-run check), so the route is rendered per request.
export const instant = false;

export default async function SetupPage() {
  await connection();
  if (await isSetupComplete()) notFound();

  return (
    <main className="min-h-dvh bg-surface">
      <div className="mx-auto w-full max-w-[720px] px-6 py-14">
        <p className="text-[13px] font-medium uppercase tracking-[0.06em] text-brand">Welcome to Orqestra</p>
        <h1 className="mt-2 font-display text-[36px] leading-[44px] font-normal text-ink">Set up your company</h1>
        <p className="mt-3 max-w-[56ch] text-muted">
          This takes about two minutes. The details below appear in the app and on reports. Nothing else is needed before you start.
        </p>
        <div className="mt-10">
          <SetupForm />
        </div>
      </div>
    </main>
  );
}
