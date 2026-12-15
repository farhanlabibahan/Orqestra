import pg from "pg";

/** Restrict demo writes to distinct databases on the same local PostgreSQL server. */
export function validateDemoTargets(real: string, demo: string): string {
  const a = new URL(real);
  const b = new URL(demo);
  const local = new Set(["localhost", "127.0.0.1", "[::1]"]);
  if (!["postgres:", "postgresql:"].includes(a.protocol) || !["postgres:", "postgresql:"].includes(b.protocol) ||
      !local.has(a.hostname) || a.hostname !== b.hostname || (a.port || "5432") !== (b.port || "5432") ||
      a.search || b.search || a.hash || b.hash) {
    throw new Error("Demo databases must use the same local PostgreSQL server without URL parameters");
  }
  const realName = decodeURIComponent(a.pathname.slice(1));
  const demoName = decodeURIComponent(b.pathname.slice(1));
  if (!realName || !demoName || realName === demoName || demoName.includes("\0")) {
    throw new Error("The demo database must have a distinct database name");
  }
  return demoName;
}

export async function verifyDemoDatabases(real: string, demo: string): Promise<void> {
  validateDemoTargets(real, demo);
  const clients = [real, demo].map(connectionString => new pg.Client({ connectionString, connectionTimeoutMillis: 5000 }));
  try {
    const names: string[] = [];
    for (const client of clients) {
      await client.connect();
      const result = await client.query<{ name: string }>("SELECT current_database() AS name");
      if (!result.rows[0]?.name) throw new Error("Database identity unavailable");
      names.push(result.rows[0].name);
    }
    if (names[0] === names[1]) throw new Error("Real and demo connections resolve to the same database");
  } finally {
    await Promise.all(clients.map(client => client.end().catch(() => {})));
  }
}
