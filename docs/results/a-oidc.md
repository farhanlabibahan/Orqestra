# A-13 OIDC single sign-on (FR-M22-01)

## What exists
- `src/server/oidc-core.ts`: pure, injectable OIDC logic (discovery, authorization URL with state + nonce + PKCE S256, signed flow cookie, code exchange, id_token validation via JWKS with RS256 using `node:crypto`, sign-in decision).
- `src/server/oidc.ts`: re-exports the core plus `oidcEnabled()`, `oidcButtonLabel()` (for the sign-in page) and `oidcConfig()`.
- `src/app/api/auth/oidc/start/route.ts`: GET, redirects to the provider and sets the `orq_oidc` cookie (httpOnly, signed with AUTH_SECRET HMAC-SHA256, 10 minutes, path `/api/auth/oidc`).
- `src/app/api/auth/oidc/callback/route.ts`: GET, validates, calls `startSession`, redirects to `/dashboard`; any failure redirects to `/sign-in?error=sso` with no detail. The flow cookie is deleted on every callback.
- `scripts/oidc-test-provider.ts`: mock provider (discovery, JWKS with a generated RSA key, auto-approving authorize, token endpoint with PKCE and client check), with fault injection used by the tests.
- Tests: `src/server/oidc-core.test.ts`.

## Rules
- A person signs in only if a local **active** user has the same **verified** email. No auto-provisioning.
- On first sign-in, a trusted provider's verified email automatically binds its issuer and subject to the existing account. Later sign-ins must match that binding and the verified email. No account is provisioned. Binding emits `user.oidc_linked`; successful sign-in emits `user.signed_in`.
- Checked in the id_token: RS256 signature against the JWKS, `iss`, `aud`, `azp` where required or supplied, `exp`, `iat`, optional `nbf`, `nonce`, and boolean `email_verified`. Discovery `issuer` must equal `OIDC_ISSUER`. Production issuer and discovered endpoints require HTTPS; HTTP loopback is allowed only outside production.

## Env vars (already defined in `src/env.ts`)
`OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`, `OIDC_NAME` (button label), `APP_URL` (redirect URI is `APP_URL/api/auth/oidc/callback`). SSO is on only when issuer, client id and secret are all set.

## Run against the test provider
```
OIDC_TEST_EMAIL=<email of an existing active user> npx tsx scripts/oidc-test-provider.ts   # port 4010 (PORT to change)
```
Then run the app with `OIDC_ISSUER=http://127.0.0.1:4010 OIDC_CLIENT_ID=orqestra OIDC_CLIENT_SECRET=test-secret OIDC_NAME=Test` and open `/api/auth/oidc/start`.
Tests: `npx vitest run src/server/oidc`.

## Deviation
This is a direct OIDC implementation, **not Auth.js**. The app uses its own revocable signed-cookie sessions and the `AuthSession` and `OidcIdentity` database tables; Auth.js adapter tables were not added.

## Verified
`npm run e2e` starts the test provider next to the app and runs the whole browser round trip (button, provider, callback, session, dashboard) plus a tampered callback. Failures are logged on the server as `OIDC sign-in failed: <reason>`; the person sees only the plain message.

Not tried: a real provider (Google, Microsoft, Keycloak).
