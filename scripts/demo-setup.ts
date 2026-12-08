// Creates and fills the demo database. Run with: npm run demo:setup
// Safe to repeat: it only ever touches the "<database>_demo" database, never the real one.
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import pg from "pg";
import { demoDatabaseUrl } from "../src/server/workspace";
import { createClient } from "../src/server/db";
import { seedDemo } from "../src/server/demo/seed";

function envValue(name: string): string | undefined {
  if (process.env[name]) return process.env[name];
  try {
    const line = readFileSync(".env", "utf8").split("\n").find((l) => l.startsWith(`${name}=`));
    return line?.slice(name.length + 1).trim();
  } catch {
    return undefined;
  }
}

async function main() {
  const real = envValue("DATABASE_URL");
  if (!real) throw new Error("DATABASE_URL is not set (copy .env.example to .env)");
  const demo = demoDatabaseUrl(real);
  const demoName = new URL(demo).pathname.slice(1);
  if (demoName === new URL(real).pathname.slice(1)) throw new Error("The demo database must differ from the real one");

  const admin = new URL(real);
  admin.pathname = "/postgres";
  const c = new pg.Client({ connectionString: admin.toString() });
  await c.connect();
  const exists = await c.query("select 1 from pg_database where datname = $1", [demoName]);
  if (exists.rowCount === 0) {
    await c.query(`create database "${demoName.replace(/"/g, "")}"`);
    console.log(`Created database ${demoName}`);
  }
  await c.end();

  execSync("npx prisma migrate deploy", { stdio: "inherit", env: { ...process.env, DATABASE_URL: demo } });

  const client = createClient(demo);
  await seedDemo(client);
  console.log("Demo company ready: Brightwave Studio (36 people).");
  await client.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
