// Which database the app is using: the real company or the demo company.
// Owner: Person A. The demo company lives in its own database (<name>_demo), so
// The choice is one switch for the whole server process. It is available only
// for explicitly enabled single-operator development; production stays real.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

export type Workspace = "real" | "demo";

const g = globalThis as unknown as { __orqWorkspace?: Workspace };

export function demoEnabled(): boolean {
  return process.env.NODE_ENV === "development" && process.env.DEMO_ENABLED === "1";
}

function stateFile(): string {
  const root = process.env.STORAGE_DIR ?? path.join(/* turbopackIgnore: true */ process.cwd(), "storage");
  return path.join(/* turbopackIgnore: true */ root, ".workspace");
}

export function getWorkspace(): Workspace {
  if (!demoEnabled()) return "real";
  if (g.__orqWorkspace) return g.__orqWorkspace;
  // A previous process's demo selection has not been verified in this process.
  return (g.__orqWorkspace = "real");
}

export function setWorkspace(next: Workspace): void {
  const value: Workspace = demoEnabled() ? next : "real";
  g.__orqWorkspace = value;
  if (!demoEnabled()) return;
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
