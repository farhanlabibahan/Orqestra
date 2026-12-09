// Tiny local OpenID Connect provider for tests and manual runs. Not for production.
//   npx tsx scripts/oidc-test-provider.ts            (port 4010, email from OIDC_TEST_EMAIL)
//   PORT=4010 OIDC_TEST_EMAIL=ada@example.com OIDC_TEST_CLIENT_ID=orqestra OIDC_TEST_CLIENT_SECRET=secret npx tsx scripts/oidc-test-provider.ts
// Authorize auto-approves for `email`. Fields of `opts` may be changed while running to simulate faults.
import { createHash, createSign, generateKeyPairSync, randomBytes } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

export type TestProviderOptions = {
  email: string;
  clientId: string;
  clientSecret: string;
  port?: number;
  emailVerified?: boolean;
  /** Fault injection */
  issuerClaim?: string; // wrong iss in the token
  audienceClaim?: string; // wrong aud
  expiresInSeconds?: number; // negative = already expired
  nonceOverride?: string; // wrong nonce
  badSignature?: boolean; // sign with another key
};

export type TestProvider = {
  issuer: string;
  opts: TestProviderOptions;
  close(): Promise<void>;
};

const b64u = (b: Buffer | string) => Buffer.from(b).toString("base64url");

export async function startTestProvider(init: Partial<TestProviderOptions> = {}): Promise<TestProvider> {
  const opts: TestProviderOptions = {
    email: "ada@example.com",
    clientId: "orqestra",
    clientSecret: "test-secret",
    emailVerified: true,
    ...init,
  };
  const kid = "test-key-1";
  const good = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const other = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const jwk = { ...good.publicKey.export({ format: "jwk" }), kid, use: "sig", alg: "RS256" };
  const codes = new Map<string, { nonce: string; challenge: string; redirectUri: string }>();
  let issuer = "";

  const server: Server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", issuer || "http://localhost");
    const json = (o: unknown, status = 200) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(o));
    };
    if (url.pathname === "/.well-known/openid-configuration") {
      return json({
        issuer,
        authorization_endpoint: `${issuer}/authorize`,
        token_endpoint: `${issuer}/token`,
        jwks_uri: `${issuer}/jwks`,
        response_types_supported: ["code"],
        id_token_signing_alg_values_supported: ["RS256"],
        token_endpoint_auth_methods_supported: ["client_secret_post", "client_secret_basic"],
        code_challenge_methods_supported: ["S256"],
      });
    }
    if (url.pathname === "/jwks") return json({ keys: [jwk] });
    if (url.pathname === "/authorize") {
      const q = url.searchParams;
      const redirectUri = q.get("redirect_uri");
      if (q.get("client_id") !== opts.clientId || !redirectUri || q.get("code_challenge_method") !== "S256" || !q.get("code_challenge")) {
        return json({ error: "invalid_request" }, 400);
      }
      const code = b64u(randomBytes(16));
      codes.set(code, { nonce: q.get("nonce") ?? "", challenge: q.get("code_challenge") as string, redirectUri });
      const back = new URL(redirectUri);
      back.searchParams.set("code", code);
      if (q.get("state")) back.searchParams.set("state", q.get("state") as string);
      res.writeHead(302, { location: back.toString() });
      return res.end();
    }
    if (url.pathname === "/token" && req.method === "POST") {
      const chunks: Buffer[] = [];
      req.on("data", (c: Buffer) => chunks.push(c));
      req.on("end", () => {
        const f = new URLSearchParams(Buffer.concat(chunks).toString());
        let id = f.get("client_id");
        let secret = f.get("client_secret");
        const basic = req.headers.authorization?.match(/^Basic (.+)$/)?.[1];
        if (basic) {
          const [i, s] = Buffer.from(basic, "base64").toString().split(":");
          id = decodeURIComponent(i);
          secret = decodeURIComponent(s ?? "");
        }
        const entry = codes.get(f.get("code") ?? "");
        if (id !== opts.clientId || secret !== opts.clientSecret || !entry) return json({ error: "invalid_client" }, 400);
        codes.delete(f.get("code") as string); // one use
        const verifier = f.get("code_verifier") ?? "";
        if (createHash("sha256").update(verifier).digest("base64url") !== entry.challenge || f.get("redirect_uri") !== entry.redirectUri) {
          return json({ error: "invalid_grant" }, 400);
        }
        const now = Math.floor(Date.now() / 1000);
        const header = b64u(JSON.stringify({ alg: "RS256", typ: "JWT", kid }));
        const payload = b64u(
          JSON.stringify({
            iss: opts.issuerClaim ?? issuer,
            sub: "test-subject-1",
            aud: opts.audienceClaim ?? opts.clientId,
            iat: now,
            exp: now + (opts.expiresInSeconds ?? 300),
            nonce: opts.nonceOverride ?? entry.nonce,
            email: opts.email,
            email_verified: opts.emailVerified ?? true,
            name: "Test Person",
          }),
        );
        const signer = createSign("RSA-SHA256").update(`${header}.${payload}`);
        const sig = signer.sign((opts.badSignature ? other.privateKey : good.privateKey));
        json({ access_token: b64u(randomBytes(16)), token_type: "Bearer", expires_in: 300, id_token: `${header}.${payload}.${b64u(sig)}` });
      });
      return;
    }
    json({ error: "not_found" }, 404);
  });

  await new Promise<void>((r) => server.listen(opts.port ?? 0, "127.0.0.1", r));
  issuer = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    issuer,
    opts,
    close: () => new Promise<void>((r) => server.close(() => r())),
  };
}

if (process.argv[1] && /oidc-test-provider\.ts$/.test(process.argv[1])) {
  const p = await startTestProvider({
    port: Number(process.env.PORT ?? 4010),
    email: process.env.OIDC_TEST_EMAIL ?? "ada@example.com",
    clientId: process.env.OIDC_TEST_CLIENT_ID ?? "orqestra",
    clientSecret: process.env.OIDC_TEST_CLIENT_SECRET ?? "test-secret",
  });
  console.log(`OIDC test provider on ${p.issuer} (signs in as ${p.opts.email})`);
}
