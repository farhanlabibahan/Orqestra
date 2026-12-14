// `npm run e2e`: creates a throwaway database, fills it with the demo company, starts the app on it,
// runs the browser tests in e2e/, then stops the app and drops the database. Your own data is never touched.
// Needs a PostgreSQL server (DATABASE_URL in .env) and a Chromium for Playwright (npx playwright install chromium).
import { execSync, spawn } from "node:child_process";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { openSync, readFileSync } from "node:fs";
import { hash } from "bcryptjs";
import { resolve } from "node:path";
import pg from "pg";
import { createClient } from "../src/server/db";
import { seedDemo } from "../src/server/demo/seed";
import { startTestProvider, type TestProvider } from "./oidc-test-provider";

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
  const officeName = `${name}_office`;
  let createdOffice = false;
  let modelServer: ReturnType<typeof createServer> | undefined;
  let code = 1;
  try {
    // A local OpenID Connect provider that signs in farzana.yeasmin, so the single sign-on button can be tested.
    provider = await startTestProvider({ email: "farzana.yeasmin@brightwave.example", clientId: "orqestra", clientSecret: "test-secret", port: 4010 });
    const env = { ...process.env, OIDC_ISSUER: provider.issuer, OIDC_CLIENT_ID: "orqestra", OIDC_CLIENT_SECRET: "test-secret", OIDC_NAME: "Test SSO", APP_URL: `http://localhost:${PORT}`, DATABASE_URL: url.toString(), NEXT_DIST_DIR: ".next-e2e", STORAGE_DIR: `/tmp/${name}` };
    const e2eSetup: Record<string, string> = {};
    if (process.env.E2E_EMPTY === "1") {
      await c.query(`create database "${officeName}"`);
      createdOffice = true;
      const office = new URL(url);
      office.pathname = `/${officeName}`;
      e2eSetup.E2E_OFFICE_URL = office.toString();
      modelServer = createServer((req, res) => {
        if (req.url !== "/v1/models") { res.writeHead(404).end(); return; }
        res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ data: [{ id: "setup-fixture-model" }, { id: "setup-second-model" }] }));
      });
      await new Promise<void>((resolve) => modelServer!.listen(0, "127.0.0.1", resolve));
      e2eSetup.E2E_MODEL_URL = `http://127.0.0.1:${(modelServer.address() as AddressInfo).port}/v1`;
    }
    execSync("npx prisma migrate deploy", { stdio: "inherit", env });
    if (process.env.E2E_EMPTY !== "1") {
      const client = createClient(url.toString());
      try {
        await seedDemo(client);
        await client.user.updateMany({ data: { passwordHash: await hash("Correct-horse-12", 4) } });
      } finally { await client.$disconnect(); }
    }

    server = spawn(process.execPath, [resolve("node_modules/next/dist/bin/next"), "dev", "--hostname", "127.0.0.1", "-p", String(PORT)], { env: { ...env, ORQESTRA_LOCAL_SETUP: "1" }, stdio: ["ignore", openSync("/tmp/e2e-server.log", "w"), openSync("/tmp/e2e-server.log", "a")] });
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
        const child = spawn("npx", ["vitest", "run", "--config", "vitest.e2e.config.mts", ...process.argv.slice(2)], { stdio: "inherit", env: { ...env, ...e2eSetup, E2E_BASE_URL: base } });
        child.once("error", () => resolve(1));
        child.on("exit", (c) => resolve(c ?? 1));
      });
      // Agent Studio uses Playwright Test rather than Vitest, against the same disposable app.
      if (process.env.E2E_EMPTY !== "1" && process.argv.slice(2).length === 0) {
        const agentCode = await new Promise<number>((resolve) => {
          const child = spawn("npx", ["playwright", "test", "--config", "playwright.agent.config.ts"], {
            stdio: "inherit",
            env: { ...env, AGENT_TEST_DATABASE_URL: url.toString(), AGENT_E2E_BASE_URL: base },
          });
          child.once("error", () => resolve(1));
          child.on("exit", (c) => resolve(c ?? 1));
        });
        if (agentCode !== 0) code = agentCode;
      }
    } catch {
      code = 1;
    }
  } finally {
    if (server && server.exitCode === null && server.signalCode === null) {
      const ended = new Promise<void>((done) => server!.once("exit", () => done()));
      server.kill("SIGTERM");
      await ended;
    }
    await provider?.close();
    if (modelServer) await new Promise<void>((resolve) => modelServer!.close(() => resolve()));
    if (createdOffice) await c.query(`drop database if exists "${officeName}" with (force)`);
    await c.query(`drop database if exists "${name}" with (force)`);
    await c.end();
    execSync("rm -rf .next-e2e");
  }
  process.exit(code);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
