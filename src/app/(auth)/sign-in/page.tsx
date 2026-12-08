import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isSetupComplete } from "@/server/org/setup";

// Sign-in (Plan 5.1). Phase 0/setup: the form is shown disabled until Phase 1 wires credentials.
// Gated on the database (first-run check), so the route is rendered per request.
export const instant = false;

export default async function SignInPage() {
  await connection();
  if (!(await isSetupComplete())) redirect("/setup");

  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg p-6">
      <section className="w-full max-w-[420px] rounded-card border border-line bg-surface p-8">
        <h1 className="font-display text-[32px] leading-10 font-normal text-ink">Sign in</h1>
        <p className="mt-1 text-muted">Email and password sign-in is built in Phase 1.</p>
        <div className="mt-6 flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-[13px] font-medium">
            Email
            <input type="email" name="email" autoComplete="username" disabled className="h-10 rounded-control border border-line bg-surface px-3 text-[15px] disabled:bg-chip" />
          </label>
          <label className="flex flex-col gap-1 text-[13px] font-medium">
            Password
            <input type="password" name="password" autoComplete="current-password" disabled className="h-10 rounded-control border border-line bg-surface px-3 text-[15px] disabled:bg-chip" />
          </label>
          <button type="button" disabled className="h-10 rounded-control bg-chip text-muted">
            Sign in
          </button>
        </div>
      </section>
    </main>
  );
}
