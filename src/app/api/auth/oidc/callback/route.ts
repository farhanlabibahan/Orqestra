import { cookies } from "next/headers";
import { connection, NextResponse, type NextRequest } from "next/server";
import { getEnv } from "@/env";
import type { RoleName } from "@/lib/roles";
import { db } from "@/server/db";
import { emit } from "@/server/events";
import { completeCallback, FLOW_COOKIE, oidcConfig, verifyFlow } from "@/server/oidc";
import { startSession } from "@/server/session";
import { setWorkspace } from "@/server/workspace";

export async function GET(request: NextRequest) {
  await connection();
  const base = getEnv().APP_URL;
  const jar = await cookies();
  const flow = verifyFlow(jar.get(FLOW_COOKIE)?.value, getEnv().AUTH_SECRET);
  jar.delete({ name: FLOW_COOKIE, path: "/api/auth/oidc" }); // one use only
  try {
    const cfg = oidcConfig();
    if (!cfg) throw new Error("disabled");
    setWorkspace("real");
    const q = request.nextUrl.searchParams;
    const r = await completeCallback({
      cfg,
      flow,
      query: { code: q.get("code"), state: q.get("state"), error: q.get("error") },
      findUserByEmail: (email) => db.user.findUnique({ where: { email }, select: { id: true, role: true, locale: true, active: true } }),
    });
    await startSession({ id: r.user.id, role: r.user.role as RoleName, locale: r.user.locale });
    // First SSO sign-in is found by looking for an earlier user.oidc_linked Event for this user.
    const linked = await db.event.findFirst({ where: { verb: "user.oidc_linked", subjectType: "User", subjectId: r.user.id }, select: { id: true } });
    if (!linked) await emit(r.user.id, "user.oidc_linked", "User", r.user.id, { issuer: cfg.issuer, sub: r.sub });
    await emit(r.user.id, "user.signed_in", "User", r.user.id, { method: "oidc" });
    return NextResponse.redirect(new URL("/dashboard", base));
  } catch (e) {
    // The person only sees a plain message; the reason goes to the server log for the administrator.
    console.error("OIDC sign-in failed:", e instanceof Error ? `${e.name} ${(e as { code?: string }).code ?? e.message}` : "unknown");
    return NextResponse.redirect(new URL("/sign-in?error=sso", base));
  }
}
