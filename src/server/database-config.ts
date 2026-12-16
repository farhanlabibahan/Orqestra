import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const file = () => path.join(/* turbopackIgnore: true */ process.env.STORAGE_DIR ?? path.join(/* turbopackIgnore: true */ process.cwd(), "storage"), ".office-database");

export function databaseUrl(): string | undefined {
  try { return readFileSync(file(), "utf8").trim() || undefined; }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return process.env.DATABASE_URL?.trim() || undefined;
  }
}

/** Only called once, after the local setup transaction succeeds. */
export function saveOfficeDatabase(url: string) {
  const destination = file();
  mkdirSync(path.dirname(destination), { recursive: true, mode: 0o700 });
  writeFileSync(`${destination}.pending`, `${url}\n`, { mode: 0o600, flag: "wx" });
  renameSync(`${destination}.pending`, destination);
}

/** True when this installation reads its database URL from the saved local setup file. */
export function hasSavedOfficeDatabase(): boolean {
  try { return Boolean(readFileSync(file(), "utf8").trim()); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return false;
  }
}

/** Forgets the saved local database choice; the database itself is not touched. */
export function forgetOfficeDatabase() {
  rmSync(file(), { force: true });
}

/** Host, port and database name only: never the user name or password. */
export function describeDatabaseUrl(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return `${u.hostname}${u.port ? `:${u.port}` : ""}/${decodeURIComponent(u.pathname.slice(1))}`;
  } catch { return null; }
}
