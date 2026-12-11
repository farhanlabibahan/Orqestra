// C-12: makes a throwaway "real" database for the hiring e2e test. Owner: Person C.
// Copies the demo database (made by `npm run demo:setup`) into DATABASE_URL and gives every user
// the same password (E2E_PASSWORD), so the test can sign in through the normal form.
// It DROPS the database in DATABASE_URL, so it refuses unless E2E_ALLOW_RESET=1 and the host is local.
import { hash } from "bcryptjs";
import pg from "pg";
import { demoDatabaseUrl } from "../src/server/workspace";

async function main() {
  const real = process.env.DATABASE_URL;
  if (!real) throw new Error("DATABASE_URL is not set");
  const url = new URL(real);
  if (process.env.E2E_ALLOW_RESET !== "1") throw new Error("Refusing: set E2E_ALLOW_RESET=1 to replace this database");
  if (!["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error(`Refusing: ${url.hostname} is not a local host`);
  const name = url.pathname.slice(1);
  const demoName = new URL(demoDatabaseUrl(real)).pathname.slice(1);
  const q = (s: string) => `"${s.replace(/"/g, "")}"`;

  const admin = new URL(real);
  admin.pathname = "/postgres";
  const c = new pg.Client({ connectionString: admin.toString() });
  await c.connect();
  await c.query(`drop database if exists ${q(name)} with (force)`);
  await c.query(`create database ${q(name)} template ${q(demoName)}`);
  await c.end();

  const db = new pg.Client({ connectionString: real });
  await db.connect();
  const passwordHash = await hash(process.env.E2E_PASSWORD ?? "Correct-horse-12", 10);
  const r = await db.query(`update "User" set "passwordHash" = $1`, [passwordHash]);
  await db.end();
  console.log(`e2e database ${name} copied from ${demoName}; ${r.rowCount} users can sign in`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
