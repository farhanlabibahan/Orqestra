// Setup helpers for the local PostgreSQL connection URL (issue #14). Pure: used by the setup form and tests.
export type DatabasePreset = { id: string; label: string; user: string; port: string; database: string };

/** Local presets only: local setup accepts loopback databases (see parseLocalDatabase). */
export const DATABASE_PRESETS: DatabasePreset[] = [
  { id: "local", label: "Local PostgreSQL (localhost:5432)", user: "postgres", port: "5432", database: "orqestra" },
  { id: "docker", label: "Docker Compose database in this repo", user: "orqestra", port: "5432", database: "orqestra" },
  { id: "postgresapp", label: "Postgres.app on macOS", user: "", port: "5432", database: "orqestra" },
  { id: "custom", label: "Custom URL", user: "", port: "", database: "" },
];

export type DatabaseParts = { user: string; password: string; port: string; database: string };

export function buildDatabaseUrl({ user, password, port, database }: DatabaseParts): string {
  const auth = user ? `${encodeURIComponent(user)}${password ? `:${encodeURIComponent(password)}` : ""}@` : "";
  return `postgresql://${auth}localhost${port ? `:${port}` : ""}/${encodeURIComponent(database)}`;
}

/** The URL with its password hidden, for showing on screen. */
export function maskDatabaseUrl(url: string): string {
  try {
    const u = new URL(url);
    if (u.password) u.password = "•••";
    return decodeURIComponent(u.toString());
  } catch { return url; }
}
