import { isRole, type RoleName } from "@/lib/roles";
// Generic OpenID Connect (authorization code + PKCE S256). Pure, injectable functions:
// no database, no Next.js, only fetch and node:crypto. Owner: Person A (FR-M22-01).
import { createHash, createHmac, createPublicKey, randomBytes, timingSafeEqual, verify } from "node:crypto";

export type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

export type OidcConfig = { issuer: string; clientId: string; clientSecret: string; redirectUri: string };

export type Discovery = {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  jwks_uri: string;
  token_endpoint_auth_methods_supported?: string[];
};

export class OidcError extends Error {
  constructor(public readonly code: string) {
    super(code);
    this.name = "OidcError";
  }
}

const TIMEOUT_MS = 8000;
const sleepFetch: FetchFn = (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });

const b64url = (b: Buffer) => b.toString("base64url");

async function getJson(fetchFn: FetchFn, url: string, init?: RequestInit): Promise<Record<string, unknown>> {
  let res: Response;
  try {
    res = await fetchFn(url, init);
  } catch {
    throw new OidcError("network");
  }
  if (!res.ok) throw new OidcError("http_" + res.status);
  try {
    const j = (await res.json()) as unknown;
    if (!j || typeof j !== "object") throw new Error();
    return j as Record<string, unknown>;
  } catch {
    throw new OidcError("bad_json");
  }
}

const isStr = (v: unknown): v is string => typeof v === "string" && v.length > 0;

function safeProviderUrl(value: string): boolean {
  try {
    const u = new URL(value);
    if (u.username || u.password || u.hash) return false;
    if (u.protocol === "https:") return true;
    return process.env.NODE_ENV !== "production" && u.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(u.hostname);
  } catch { return false; }
}

export async function discover(issuer: string, fetchFn: FetchFn = sleepFetch): Promise<Discovery> {
  if (!safeProviderUrl(issuer) || new URL(issuer).search) throw new OidcError("unsafe_issuer");
  const url = issuer.replace(/\/+$/, "") + "/.well-known/openid-configuration";
  const j = await getJson(fetchFn, url);
  if (j.issuer !== issuer) throw new OidcError("discovery_issuer_mismatch");
  if (!isStr(j.authorization_endpoint) || !isStr(j.token_endpoint) || !isStr(j.jwks_uri)) {
    throw new OidcError("discovery_incomplete");
  }
  if (![j.authorization_endpoint, j.token_endpoint, j.jwks_uri].every((endpoint) => safeProviderUrl(endpoint as string))) throw new OidcError("unsafe_endpoint");
  return j as unknown as Discovery;
}

export type AuthRequest = { url: string; state: string; nonce: string; verifier: string };

export function pkceChallenge(verifier: string): string {
  return b64url(createHash("sha256").update(verifier).digest());
}

export function buildAuthRequest(cfg: OidcConfig, d: Discovery, rand: (n: number) => Buffer = randomBytes): AuthRequest {
  const state = b64url(rand(24));
  const nonce = b64url(rand(24));
  const verifier = b64url(rand(48));
  const u = new URL(d.authorization_endpoint);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("client_id", cfg.clientId);
  u.searchParams.set("redirect_uri", cfg.redirectUri);
  u.searchParams.set("scope", "openid email profile");
  u.searchParams.set("state", state);
  u.searchParams.set("nonce", nonce);
  u.searchParams.set("code_challenge", pkceChallenge(verifier));
  u.searchParams.set("code_challenge_method", "S256");
  return { url: u.toString(), state, nonce, verifier };
}

// ---- short-lived signed flow cookie (state, nonce, PKCE verifier) ----
export const FLOW_COOKIE = "orq_oidc";
export const FLOW_MINUTES = 10;
export type FlowPayload = { state: string; nonce: string; verifier: string; exp: number; entryRole?: RoleName };

const hmac = (body: string, secret: string) => createHmac("sha256", secret).update(body).digest("base64url");

export function signFlow(p: Omit<FlowPayload, "exp">, secret: string, now = Date.now()): string {
  const body = Buffer.from(JSON.stringify({ ...p, exp: now + FLOW_MINUTES * 60_000 }), "utf8").toString("base64url");
  return `${body}.${hmac(body, secret)}`;
}

export function verifyFlow(token: string | undefined, secret: string, now = Date.now()): FlowPayload | null {
  if (!token) return null;
  const [body, sig, extra] = token.split(".");
  if (!body || !sig || extra !== undefined) return null;
  const a = Buffer.from(hmac(body, secret));
  const b = Buffer.from(sig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as FlowPayload;
    if (!isStr(p.state) || !isStr(p.nonce) || !isStr(p.verifier) || typeof p.exp !== "number" || p.exp <= now) return null;
    if (p.entryRole !== undefined && !isRole(p.entryRole)) return null;
    return p;
  } catch {
    return null;
  }
}

/** True when the state returned by the provider equals the one in the cookie. */
export function stateMatches(returned: string | null | undefined, expected: string): boolean {
  if (!returned) return false;
  const a = Buffer.from(returned);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

// ---- token exchange ----
export async function exchangeCode(
  cfg: OidcConfig,
  d: Discovery,
  code: string,
  verifier: string,
  fetchFn: FetchFn = sleepFetch,
): Promise<{ idToken: string }> {
  const form = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: cfg.redirectUri,
    code_verifier: verifier,
  });
  const headers: Record<string, string> = { "content-type": "application/x-www-form-urlencoded", accept: "application/json" };
  const methods = d.token_endpoint_auth_methods_supported;
  if (methods && !methods.includes("client_secret_post") && methods.includes("client_secret_basic")) {
    headers.authorization = "Basic " + Buffer.from(`${encodeURIComponent(cfg.clientId)}:${encodeURIComponent(cfg.clientSecret)}`).toString("base64");
  } else {
    form.set("client_id", cfg.clientId);
    form.set("client_secret", cfg.clientSecret);
  }
  const j = await getJson(fetchFn, d.token_endpoint, { method: "POST", headers, body: form.toString() });
  if (!isStr(j.id_token)) throw new OidcError("no_id_token");
  return { idToken: j.id_token };
}

// ---- id_token validation ----
export type Jwk = { kty: string; kid?: string; alg?: string; use?: string; n?: string; e?: string };
export type IdClaims = { sub: string; email: string };

export async function fetchJwks(d: Discovery, fetchFn: FetchFn = sleepFetch): Promise<Jwk[]> {
  const j = await getJson(fetchFn, d.jwks_uri);
  if (!Array.isArray(j.keys)) throw new OidcError("bad_jwks");
  return j.keys as Jwk[];
}

const parseJson = (s: string): Record<string, unknown> => {
  const v = JSON.parse(Buffer.from(s, "base64url").toString("utf8")) as unknown;
  if (!v || typeof v !== "object") throw new Error();
  return v as Record<string, unknown>;
};

export function verifyIdToken(
  token: string,
  o: { keys: Jwk[]; issuer: string; clientId: string; nonce: string; now?: number },
): IdClaims {
  const parts = token.split(".");
  if (parts.length !== 3) throw new OidcError("malformed");
  let header: Record<string, unknown>;
  let claims: Record<string, unknown>;
  try {
    header = parseJson(parts[0]);
    claims = parseJson(parts[1]);
  } catch {
    throw new OidcError("malformed");
  }
  if (header.alg !== "RS256") throw new OidcError("alg");
  const candidates = o.keys.filter((k) => k.kty === "RSA" && (k.use === undefined || k.use === "sig") && (!isStr(header.kid) || k.kid === header.kid));
  let ok = false;
  for (const k of candidates) {
    try {
      const pub = createPublicKey({ key: k as never, format: "jwk" });
      if (verify("RSA-SHA256", Buffer.from(`${parts[0]}.${parts[1]}`), pub, Buffer.from(parts[2], "base64url"))) {
        ok = true;
        break;
      }
    } catch {
      /* try next key */
    }
  }
  if (!ok) throw new OidcError("signature");
  const now = o.now ?? Date.now();
  if (claims.iss !== o.issuer) throw new OidcError("issuer");
  const aud = claims.aud;
  const audOk = typeof aud === "string" ? aud === o.clientId : Array.isArray(aud) && aud.includes(o.clientId);
  if (!audOk) throw new OidcError("audience");
  if (Array.isArray(aud) && aud.length > 1 && claims.azp !== o.clientId) throw new OidcError("azp");
  if (claims.azp !== undefined && claims.azp !== o.clientId) throw new OidcError("azp");
  if (typeof claims.exp !== "number" || !Number.isFinite(claims.exp) || claims.exp * 1000 <= now) throw new OidcError("expired");
  if (typeof claims.iat !== "number" || !Number.isFinite(claims.iat) || claims.iat * 1000 > now + 60_000) throw new OidcError("iat");
  if (claims.nbf !== undefined && (typeof claims.nbf !== "number" || !Number.isFinite(claims.nbf) || claims.nbf * 1000 > now + 60_000)) throw new OidcError("nbf");
  if (typeof claims.nonce !== "string" || !stateMatches(claims.nonce, o.nonce)) throw new OidcError("nonce");
  if (claims.email_verified !== true) throw new OidcError("email_unverified");
  if (!isStr(claims.email) || !isStr(claims.sub)) throw new OidcError("claims");
  return { sub: claims.sub, email: claims.email.trim().toLowerCase() };
}

// ---- who may sign in ----
export type LocalUser = { id: string; role: string; locale: string; active: boolean; authVersion: number };
export type SignInDecision =
  | { ok: true; user: Omit<LocalUser, "active"> }
  | { ok: false; reason: "unknown_user" | "inactive" };

/** Only an existing ACTIVE local user with the same verified email may sign in. No provisioning. */
export async function decideSignIn(
  email: string,
  findUserByEmail: (email: string) => Promise<LocalUser | null>,
): Promise<SignInDecision> {
  const u = await findUserByEmail(email.trim().toLowerCase());
  if (!u) return { ok: false, reason: "unknown_user" };
  if (!u.active) return { ok: false, reason: "inactive" };
  return { ok: true, user: { id: u.id, role: u.role, locale: u.locale, authVersion: u.authVersion } };
}

/** The whole callback after the cookie is read, with everything injected. Throws OidcError on any failure. */
export async function completeCallback(o: {
  cfg: OidcConfig;
  flow: FlowPayload | null;
  query: { code?: string | null; state?: string | null; error?: string | null };
  findUserByEmail: (email: string) => Promise<LocalUser | null>;
  fetchFn?: FetchFn;
  now?: number;
}): Promise<{ user: Omit<LocalUser, "active">; email: string; sub: string }> {
  const { cfg, flow, query } = o;
  if (!flow) throw new OidcError("no_flow");
  if (query.error) throw new OidcError("provider_error");
  if (!stateMatches(query.state, flow.state)) throw new OidcError("state");
  if (!query.code) throw new OidcError("no_code");
  const d = await discover(cfg.issuer, o.fetchFn);
  const { idToken } = await exchangeCode(cfg, d, query.code, flow.verifier, o.fetchFn);
  const keys = await fetchJwks(d, o.fetchFn);
  const claims = verifyIdToken(idToken, { keys, issuer: cfg.issuer, clientId: cfg.clientId, nonce: flow.nonce, now: o.now });
  const decision = await decideSignIn(claims.email, o.findUserByEmail);
  if (!decision.ok) throw new OidcError(decision.reason);
  return { user: decision.user, email: claims.email, sub: claims.sub };
}
