// Single Prisma client (Plan 3.3 server/db.ts). Owner: Person A.
// Uses the pg driver adapter required by Prisma 7. Created lazily so that
// importing this module does not open a connection.
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const globalForDb = globalThis as unknown as { __orqDb?: PrismaClient };

function create(): PrismaClient {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
}

export const db: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    globalForDb.__orqDb ??= create();
    return Reflect.get(globalForDb.__orqDb, prop);
  },
});
