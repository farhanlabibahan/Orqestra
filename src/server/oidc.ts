// OIDC wiring for the app: env, helpers for the sign-in page. Owner: Person A (FR-M22-01).
import { getEnv } from "@/env";
import type { OidcConfig } from "@/server/oidc-core";

export * from "@/server/oidc-core";

/** True when an issuer, client id and client secret are all configured. */
export function oidcEnabled(): boolean {
  try {
    const e = getEnv();
    return Boolean(e.OIDC_ISSUER && e.OIDC_CLIENT_ID && e.OIDC_CLIENT_SECRET);
  } catch {
    return false;
  }
}

/** Text for the sign-in button. */
export function oidcButtonLabel(): string {
  let name: string | undefined;
  try {
    name = getEnv().OIDC_NAME?.trim();
  } catch {
    name = undefined;
  }
  return `Sign in with ${name || "SSO"}`;
}

export function oidcConfig(): OidcConfig | null {
  if (!oidcEnabled()) return null;
  const e = getEnv();
  return {
    issuer: e.OIDC_ISSUER as string,
    clientId: e.OIDC_CLIENT_ID as string,
    clientSecret: e.OIDC_CLIENT_SECRET as string,
    redirectUri: new URL("/api/auth/oidc/callback", e.APP_URL).toString(),
  };
}
