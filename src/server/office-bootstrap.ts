import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { headers } from "next/headers";
import pg from "pg";
import { cleanDatabaseUrl, describeTarget, directDatabaseUrl, isLoopbackHost } from "@/lib/database-url";

export const isLoopback = (hostname: string): boolean => isLoopbackHost(hostname);

/** Hosted installations keep the operator-controlled environment connection. */
export async function isLocalSetup(): Promise<boolean> {
  if (process.env.NODE_ENV !== "development" || process.env.ORQESTRA_LOCAL_SETUP !== "1") return false;
  const h = await headers();
  try {
    const host = new URL(`http://${h.get("host") ?? ""}`);
    const origin = h.get("origin");
    return isLoopback(host.hostname) && !h.has("forwarded") && (!origin || new URL(origin).host === host.host);
  } catch { return false; }
}

/** One URL for any PostgreSQL, local or online (see cleanDatabaseUrl for what is accepted). */
export const parseDatabaseUrl = (input: string): string | null => cleanDatabaseUrl(input);

export class OfficeDatabaseError extends Error {}

/** A hosted database can take several seconds to wake up (Neon scales to zero); a local one answers at once. */
const timeoutFor = (url: string): number => (describeTarget(url)?.local === false ? 20_000 : 4_000);

function probeClient(url: string): pg.Client {
  const ms = timeoutFor(url);
  return new pg.Client({ connectionString: url, connectionTimeoutMillis: ms, statement_timeout: ms });
}

/** What went wrong, in words a person can act on. Never repeats the URL, user name or password. */
export function explainDatabaseError(error: unknown, url: string): string {
  const e = error as { code?: string; message?: string };
  const t = describeTarget(url);
  const where = t ? `${t.host}${t.local ? "" : " (online)"}` : "that database";
  const msg = e.message ?? "";
  if (e.code === "ENOTFOUND" || /getaddrinfo/.test(msg)) return `The host name was not found. Check the address in the URL (${where}) and your internet connection.`;
  if (e.code === "ECONNREFUSED") return t?.local ? "Nothing is listening on that port. Start PostgreSQL, or check the port in the URL." : `${where} refused the connection. Check the host and port.`;
  if (e.code === "28P01" || /password authentication failed/i.test(msg)) return "The user name or password was rejected. Copy the connection URL again from your database provider.";
  if (e.code === "28000" || /no pg_hba|role .* does not exist/i.test(msg)) return "That user is not allowed to connect, or does not exist.";
  if (e.code === "3D000" || /database .* does not exist/i.test(msg)) return `The database "${t?.database ?? ""}" does not exist on that server. Create it first, or fix the name at the end of the URL.`;
  if (/SSL|TLS|self.signed|certificate|insecure|sslmode/i.test(msg)) return "The secure (SSL) connection failed. Add ?sslmode=require to the end of the URL, or ?sslmode=disable for a local database without SSL.";
  if (e.code === "ETIMEDOUT" || /timeout|timed out/i.test(msg)) return t?.local ? "The connection timed out." : `${where} did not answer in time. If it was idle it may be waking up: wait a few seconds and try again. Also check that your network allows the connection.`;
  if (/channel binding|SASL/i.test(msg)) return "The login method was refused. Remove &channel_binding=require from the URL and try again.";
  return "Could not connect to that PostgreSQL database. Check the URL.";
}
export async function migrateOfficeDatabase(url: string) {
  const probe = probeClient(directDatabaseUrl(url));
  try {
    await probe.connect();
    const { rows } = await probe.query<{ tablename: string }>("SELECT tablename FROM pg_tables WHERE schemaname = 'public'");
    const tables = new Set(rows.map((row) => row.tablename));
    if (tables.size) {
      if (!tables.has("_prisma_migrations") || !tables.has("Organisation") || !tables.has("User")) throw new OfficeDatabaseError("Choose an empty database or an unused Orqestra database.");
      const { rowCount } = await probe.query('SELECT 1 FROM "Organisation" LIMIT 1');
      if (rowCount) throw new OfficeDatabaseError("That database already contains an Orqestra company.");
      const users = await probe.query('SELECT 1 FROM "User" LIMIT 1');
      if (users.rowCount) throw new OfficeDatabaseError("That database still contains existing accounts.");
    }
  } catch (error) {
    if (error instanceof OfficeDatabaseError) throw error;
    throw new OfficeDatabaseError(explainDatabaseError(error, url));
  } finally { await probe.end().catch(() => {}); }

  await deployMigrations(url);
}

async function deployMigrations(url: string) {
  try {
    const cli = path.join(/* turbopackIgnore: true */ process.cwd(), "node_modules/prisma/build/index.js");
    await promisify(execFile)(process.execPath, [cli, "migrate", "deploy"], { cwd: process.cwd(), env: { ...process.env, DATABASE_URL: directDatabaseUrl(url) }, timeout: 75_000 });
  } catch { throw new OfficeDatabaseError("Connected, but the tables could not be created. Check that the database user can create tables in the public schema, and that no other tool is using the database right now."); }
}

/**
 * Reconnects a local installation to an existing Orqestra company database (issue #13):
 * it must be reachable and already hold a company. Pending migrations are applied.
 */
export async function verifyExistingOfficeDatabase(url: string) {
  const probe = probeClient(directDatabaseUrl(url));
  try {
    await probe.connect();
    const { rows } = await probe.query<{ tablename: string }>("SELECT tablename FROM pg_tables WHERE schemaname = 'public'");
    const tables = new Set(rows.map((row) => row.tablename));
    if (!tables.has("_prisma_migrations") || !tables.has("Organisation")) throw new OfficeDatabaseError("That database has no Orqestra company. To start a new company, set up again instead.");
    const { rowCount } = await probe.query('SELECT 1 FROM "Organisation" LIMIT 1');
    if (!rowCount) throw new OfficeDatabaseError("That database has no Orqestra company. To start a new company, set up again instead.");
  } catch (error) {
    if (error instanceof OfficeDatabaseError) throw error;
    throw new OfficeDatabaseError(explainDatabaseError(error, url));
  } finally { await probe.end().catch(() => {}); }
  await deployMigrations(url);
}

export type OfficeProbe = { reachable: boolean; database: string; hasCompany: boolean; hasTables: boolean; problem?: string };

/** Issue #42: checks a database without changing anything (no migrations, no writes). */
export async function probeOfficeDatabase(url: string): Promise<OfficeProbe> {
  const database = decodeURIComponent(new URL(url).pathname.slice(1));
  const probe = probeClient(directDatabaseUrl(url));
  try {
    await probe.connect();
    const { rows } = await probe.query<{ tablename: string }>("SELECT tablename FROM pg_tables WHERE schemaname = 'public'");
    const tables = new Set(rows.map((row) => row.tablename));
    const hasTables = tables.has("_prisma_migrations") && tables.has("Organisation");
    const hasCompany = hasTables && Boolean((await probe.query('SELECT 1 FROM "Organisation" LIMIT 1')).rowCount);
    return { reachable: true, database, hasCompany, hasTables };
  } catch (error) {
    return { reachable: false, database, hasCompany: false, hasTables: false, problem: explainDatabaseError(error, url) };
  } finally { await probe.end().catch(() => {}); }
}
