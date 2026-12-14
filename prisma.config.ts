import { databaseUrl } from "./src/server/database-config";
import { defineConfig } from "prisma/config";

// The real URL comes from DATABASE_URL (see .env.example). The fallback
// only lets `prisma generate` and `prisma validate` run without a database.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL ?? databaseUrl() ?? "postgresql://unused@127.0.0.1:1/unconfigured",
  },
});
