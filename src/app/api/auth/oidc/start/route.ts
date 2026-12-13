import { cookies } from "next/headers";
import { connection, NextResponse } from "next/server";
import { getEnv } from "@/env";
import { buildAuthRequest, discover, FLOW_COOKIE, FLOW_MINUTES, oidcConfig, signFlow } from "@/server/oidc";

export async function GET() {
  await connection();
  const fail = () => NextResponse.redirect(new URL("/sign-in?error=sso", getEnv().APP_URL));
  const cfg = oidcConfig();
  if (!cfg) return fail();
  try {
    const d = await discover(cfg.issuer);
    const req = buildAuthRequest(cfg, d);
    (await cookies()).set(FLOW_COOKIE, signFlow(req, getEnv().AUTH_SECRET), {
      httpOnly: true,
      sameSite: "lax", // the provider redirects back with a top-level GET
      secure: process.env.NODE_ENV === "production",
      path: "/api/auth/oidc",
      maxAge: FLOW_MINUTES * 60,
    });
    return NextResponse.redirect(req.url);
  } catch {
    return fail();
  }
}
