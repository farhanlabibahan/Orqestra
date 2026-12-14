import { connection } from "next/server";
import { notFound } from "next/navigation";
import { ROLE_ENTRY } from "@/lib/role-entry";
import { ROLES } from "@/lib/roles";
import { devLoginAvailable, quickSignIn } from "./actions";

export const instant = false;

export default async function DevLoginPage() {
  await connection();
  if (!(await devLoginAvailable())) notFound();
  return <main className="mx-auto w-full max-w-md px-6 py-16">
    <h1 className="mb-2 text-3xl">Developer sign-in</h1>
    <p className="mb-6 text-sm text-muted">Local test company · sample data</p>
    <form action={quickSignIn} className="grid gap-2">
      {ROLES.map((role) => <button key={role} name="role" value={role} type="submit" className="min-h-12 border border-line px-4 text-left text-ink hover:bg-tint">{ROLE_ENTRY[role].label}</button>)}
    </form>
  </main>;
}
