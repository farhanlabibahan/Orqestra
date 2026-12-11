// Which database the app is using: the real company or the demo company.
// Owner: Person A. The demo company lives in its own database (<name>_demo), so
// demo data can never mix with real data. The choice is one switch for the whole
// server process, which fits the desktop app (one person at a time). A shared
// multi-user server must set DEMO_ENABLED=0, which pins the app to the real database.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

export type Workspace = "real" | "demo";

const g = globalThis as unknown as { __orqWorkspace?: Workspace };

export function demoEnabled(): boolean {
  return process.env.DEMO_ENABLED !== "0";
}

function stateFile(): string {
  const root = process.env.STORAGE_DIR ?? path.join(/* turbopackIgnore: true */ process.cwd(), "storage");
  return path.join(/* turbopackIgnore: true */ root, ".workspace");
}

export function getWorkspace(): Workspace {
  if (!demoEnabled()) return "real";
  if (g.__orqWorkspace) return g.__orqWorkspace;
  let value: Workspace = "real";
  try {
    if (readFileSync(stateFile(), "utf8").trim() === "demo") value = "demo";
  } catch {
    // no file yet: real company
  }
  g.__orqWorkspace = value;
  return value;
}

export function setWorkspace(next: Workspace): void {
  const value: Workspace = demoEnabled() ? next : "real";
  g.__orqWorkspace = value;
  try {
    mkdirSync(path.dirname(stateFile()), { recursive: true });
    writeFileSync(stateFile(), value);
  } catch {
    // the in-memory value still applies for this run
  }
}

/** The demo database URL: DEMO_DATABASE_URL, or the real URL with "_demo" added to the database name. */
export function demoDatabaseUrl(realUrl: string): string {
  if (process.env.DEMO_DATABASE_URL) return process.env.DEMO_DATABASE_URL;
  const u = new URL(realUrl);
  u.pathname = `${u.pathname.replace(/\/$/, "")}_demo`;
  return u.toString();
}
