// Creates and fills the demo database. Run with: npm run demo:setup
// Overwrites the selected demo database after verifying it differs from the real database.
import { execSync } from "node:child_process";
import { loadEnvConfig } from "@next/env";
import pg from "pg";
import { demoDatabaseUrl } from "../src/server/workspace";
import { databaseUrl } from "../src/server/database-config";
import { createClient } from "../src/server/db";
import { validateDemoTargets, verifyDemoDatabases } from "../src/server/demo/database-safety";
import { seedDemo } from "../src/server/demo/seed";

loadEnvConfig(process.cwd());

async function main() {
  if (process.env.DEMO_ENABLED !== "1") throw new Error("Set DEMO_ENABLED=1 for local demo setup");
  const real = databaseUrl();
  if (!real) throw new Error("DATABASE_URL is not set (copy .env.example to .env)");
  const demo = demoDatabaseUrl(real);
  const demoName = validateDemoTargets(real, demo);
  if (Buffer.byteLength(demoName) > 63) throw new Error("Demo database name exceeds PostgreSQL's 63-byte limit");

  const c = new pg.Client({ connectionString: real, connectionTimeoutMillis: 5000 });
  try {
    await c.connect();
    const identity = await c.query<{ name: string }>("SELECT current_database() AS name");
    if (!identity.rows[0]?.name || identity.rows[0].name === demoName) throw new Error("Cannot prove the demo database differs from the real database");
    const exists = await c.query("select 1 from pg_database where datname = $1", [demoName]);
    if (exists.rowCount === 0) {
      await c.query(`create database "${demoName.replace(/"/g, '""')}"`);
      console.log(`Created database ${demoName}`);
    }
  } finally {
    await c.end().catch(() => {});
  }

  await verifyDemoDatabases(real, demo);

  execSync("npx prisma migrate deploy", { stdio: "inherit", env: { ...process.env, DATABASE_URL: demo } });

  const client = createClient(demo);
  try {
    await seedDemo(client);
    console.log("Demo company ready: Brightwave Studio (36 people).");
  } finally {
    await client.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
