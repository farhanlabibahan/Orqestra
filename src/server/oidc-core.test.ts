import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startTestProvider, type TestProvider } from "../../scripts/oidc-test-provider";
import {
  buildAuthRequest, completeCallback, decideSignIn, discover, FLOW_COOKIE, pkceChallenge, signFlow, verifyFlow,
  type LocalUser, type OidcConfig,
} from "./oidc-core";

const SECRET = "x".repeat(40);
let p: TestProvider;
let cfg: OidcConfig;
const ada: LocalUser = { id: "u1", role: "EMPLOYEE", locale: "en", active: true, authVersion: 0 };
const users: Record<string, LocalUser> = { "ada@example.com": ada, "gone@example.com": { ...ada, id: "u2", active: false } };
const find = async (e: string) => users[e] ?? null;

beforeAll(async () => {
  p = await startTestProvider({ email: "ada@example.com" });
  cfg = { issuer: p.issuer, clientId: "orqestra", clientSecret: "test-secret", redirectUri: "http://app.test/api/auth/oidc/callback" };
});
afterAll(() => p.close());

/** Runs start + authorize at the provider + callback, as a browser would. */
async function run(over: Partial<typeof p.opts> = {}, tweak?: (q: { state: string | null }) => void, flowSecret = SECRET) {
  Object.assign(p.opts, { email: "ada@example.com", emailVerified: true, issuerClaim: undefined, audienceClaim: undefined, expiresInSeconds: undefined, nonceOverride: undefined, badSignature: false }, over);
  const d = await discover(cfg.issuer);
  const auth = buildAuthRequest(cfg, d);
  const cookie = signFlow(auth, SECRET);
  const res = await fetch(auth.url, { redirect: "manual" });
  const back = new URL(res.headers.get("location") as string);
  const query = { code: back.searchParams.get("code"), state: back.searchParams.get("state") };
  tweak?.(query);
  return completeCallback({ cfg, flow: verifyFlow(cookie, flowSecret), query, findUserByEmail: find });
}
const code = (e: unknown) => (e as { code?: string }).code;
const fails = async (pr: Promise<unknown>, c: string) => {
  const e = await pr.then(() => null, (x: unknown) => x);
  expect(code(e)).toBe(c);
};

describe("oidc core", () => {
  it("discovers and builds an S256 request with state and nonce", async () => {
    const d = await discover(p.issuer);
    const a = buildAuthRequest(cfg, d);
    const u = new URL(a.url);
    expect(u.searchParams.get("code_challenge_method")).toBe("S256");
    expect(u.searchParams.get("code_challenge")).toBe(pkceChallenge(a.verifier));
    expect(u.searchParams.get("state")).toBe(a.state);
    expect(u.searchParams.get("nonce")).toBe(a.nonce);
    expect(FLOW_COOKIE).toBe("orq_oidc");
  });
  it("rejects discovery whose issuer differs", async () => {
    await fails(discover(p.issuer + "/", undefined), "discovery_issuer_mismatch");
  });
  it("signs in an existing active user", async () => {
    const r = await run();
    expect(r.user).toEqual({ id: "u1", role: "EMPLOYEE", locale: "en", authVersion: 0 });
  });
  it("matches email case-insensitively", async () => {
    expect((await run({ email: "Ada@Example.com" })).user.id).toBe("u1");
  });
  it("rejects wrong issuer", () => fails(run({ issuerClaim: "http://evil.test" }), "issuer"));
  it("rejects wrong audience", () => fails(run({ audienceClaim: "other" }), "audience"));
  it("rejects expired token", () => fails(run({ expiresInSeconds: -10 }), "expired"));
  it("rejects bad nonce", () => fails(run({ nonceOverride: "nope" }), "nonce"));
  it("rejects bad signature", () => fails(run({ badSignature: true }), "signature"));
  it("rejects unverified email", () => fails(run({ emailVerified: false }), "email_unverified"));
  it("rejects unknown user (no provisioning)", () => fails(run({ email: "new@example.com" }), "unknown_user"));
  it("rejects deactivated user", () => fails(run({ email: "gone@example.com" }), "inactive"));
  it("rejects state mismatch", () => fails(run({}, (q) => void (q.state = "forged")), "state"));
  it("rejects a flow cookie signed with another secret or expired", async () => {
    await fails(run({}, undefined, "y".repeat(40)), "no_flow");
    const t = signFlow({ state: "a", nonce: "b", verifier: "c" }, SECRET, 0);
    expect(verifyFlow(t, SECRET, 11 * 60_000)).toBeNull();
    expect(verifyFlow(t, SECRET, 9 * 60_000)).not.toBeNull();
  });
  it("rejects a provider error and a wrong client secret", async () => {
    const d = await discover(p.issuer);
    await fails(completeCallback({ cfg, flow: { state: "s", nonce: "n", verifier: "v", exp: Date.now() + 1000 }, query: { error: "access_denied", state: "s" }, findUserByEmail: find }), "provider_error");
    const a = buildAuthRequest({ ...cfg, clientSecret: "wrong" }, d);
    const back = new URL((await fetch(a.url, { redirect: "manual" })).headers.get("location") as string);
    await fails(
      completeCallback({ cfg: { ...cfg, clientSecret: "wrong" }, flow: { ...a, exp: Date.now() + 1000 }, query: { code: back.searchParams.get("code"), state: a.state }, findUserByEmail: find }),
      "http_400",
    );
  });
  it("decideSignIn is pure over the injected lookup", async () => {
    expect((await decideSignIn(" ADA@example.com ", find)).ok).toBe(true);
    expect(await decideSignIn("x@y.z", find)).toEqual({ ok: false, reason: "unknown_user" });
  });
});
