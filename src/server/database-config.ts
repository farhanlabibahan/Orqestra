import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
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
