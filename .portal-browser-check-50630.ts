// `npm run e2e`: creates a throwaway database, fills it with the demo company, starts the app on it,
// runs the browser tests in e2e/, then stops the app and drops the database. Your own data is never touched.
// Needs a PostgreSQL server (DATABASE_URL in .env) and a Chromium for Playwright (npx playwright install chromium).
import { execSync, spawn } from "node:child_process";
import { openSync, readFileSync } from "node:fs";
import { hash } from "bcryptjs";
import pg from "pg";
import { createClient } from "./src/server/db";
import { seedDemo } from "./src/server/demo/seed";
import { startTestProvider, type TestProvider } from "./scripts/oidc-test-provider";

const PORT = Number(process.env.E2E_PORT ?? 3199);

function envValue(name: string): string | undefined {
  if (process.env[name]) return process.env[name];
  try {
    return readFileSync(".env", "utf8").split("\n").find((l) => l.startsWith(`${name}=`))?.slice(name.length + 1).trim();
  } catch {
    return undefined;
  }
}

async function main() {
  const real = envValue("DATABASE_URL");
  if (!real) throw new Error("DATABASE_URL is not set (copy .env.example to .env)");
  const name = `orqestra_e2e_${Date.now()}`;
  const url = new URL(real);
  url.pathname = `/${name}`;
  const admin = new URL(real);
  admin.pathname = "/postgres";

  const c = new pg.Client({ connectionString: admin.toString() });
  await c.connect();
  await c.query(`create database "${name}"`);
  let server: ReturnType<typeof spawn> | undefined;
  let provider: TestProvider | undefined;
  let code = 1;
  try {
    // A local OpenID Connect provider that signs in farzana.yeasmin, so the single sign-on button can be tested.
    provider = await startTestProvider({ email: "farzana.yeasmin@brightwave.example", clientId: "orqestra", clientSecret: "test-secret", port: 4010 });
    const env = { ...process.env, OIDC_ISSUER: provider.issuer, OIDC_CLIENT_ID: "orqestra", OIDC_CLIENT_SECRET: "test-secret", OIDC_NAME: "Test SSO", APP_URL: `http://localhost:${PORT}`, DATABASE_URL: url.toString(), NEXT_DIST_DIR: ".next-portal-check-50630", STORAGE_DIR: `/tmp/${name}` };
    execSync("npx prisma migrate deploy", { stdio: "inherit", env });
    const client = createClient(url.toString());
    await seedDemo(client);
    await client.user.updateMany({ data: { passwordHash: await hash("Correct-horse-12", 4) } });
    await client.$disconnect();

    server = spawn("npx", ["next", "dev", "--webpack", "-p", String(PORT)], { env, stdio: ["ignore", openSync("/tmp/orqestra-portal-next.log", "w"), openSync("/tmp/orqestra-portal-next.log", "a")] });
    const base = `http://localhost:${PORT}`;
    for (let i = 0; i < 120; i++) {
      try {
        if ((await fetch(`${base}/api/health`)).ok) break;
      } catch {}
      await new Promise((r) => setTimeout(r, 1000));
    }
    try {
      // Asynchronous on purpose: the test OpenID provider lives in this process and must keep answering requests.
      code = await new Promise<number>((resolve) => {
        const child = spawn("npx", ["vitest", "run", "--config", "vitest.e2e.config.mts", "e2e/roles.spec.ts", "e2e/sso.spec.ts", "-t", "keeps team workflows|single sign-on", "--testTimeout", "240000"], { stdio: "inherit", env: { ...env, E2E_BASE_URL: base } });
        child.on("exit", (c) => resolve(c ?? 1));
      });
    } catch {
      code = 1;
    }
  } finally {
    server?.kill("SIGTERM");
    await provider?.close();
    execSync("pkill -f 'next dev -p " + PORT + "' || true");
    await c.query(`drop database if exists "${name}" with (force)`);
    await c.end();
    execSync("rm -rf .next-portal-check-50630");
  }
  process.exit(code);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
