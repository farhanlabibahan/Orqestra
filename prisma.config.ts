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
    url: process.env.DATABASE_URL ?? "postgresql://farhanlabibahan@localhost:5432/orqestra",
  },
});
