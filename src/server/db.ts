// Prisma client (Plan 3.3 server/db.ts). Owner: Person A. Frozen interface: `db`.
// Uses the pg driver adapter required by Prisma 7. Clients are created lazily, one per
// workspace (real or demo), so importing this module opens no connection.
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { demoDatabaseUrl, getWorkspace, type Workspace } from "@/server/workspace";

const globalForDb = globalThis as unknown as { __orqDbs?: Partial<Record<Workspace, PrismaClient>> };

export function createClient(url: string): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
}

export function dbForWorkspace(ws: Workspace): PrismaClient {
  const clients = (globalForDb.__orqDbs ??= {});
  if (!clients[ws]) {
    const real = process.env.DATABASE_URL;
    if (!real) throw new Error("DATABASE_URL is not set");
    clients[ws] = createClient(ws === "demo" ? demoDatabaseUrl(real) : real);
  }
  return clients[ws]!;
}

export const db: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    return Reflect.get(dbForWorkspace(getWorkspace()), prop);
  },
});
