// AUD-010 group 1 (FR-M1-10): `seed` and `seed --demo` can be run twice without changing any table.
// Needs two empty, freshly migrated databases whose names start with orqestra_aud010_seed:
//   AUD010_SEED_DATABASE_URL (base seed) and AUD010_SEED_DEMO_DATABASE_URL (the "real" database of a demo run;
//   the demo company itself goes to the separate "<name>_demo" database that scripts/demo-setup.ts creates).
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createClient } from "@/server/db";

const base = process.env.AUD010_SEED_DATABASE_URL;
const demo = process.env.AUD010_SEED_DEMO_DATABASE_URL;
for (const url of [base, demo]) {
  if (url && !new URL(url).pathname.startsWith("/orqestra_aud010_seed")) throw new Error("AUD-010 seed tests require a dedicated orqestra_aud010_seed database");
}
if (base && base === demo) throw new Error("AUD-010 seed tests need two different databases");

function seed(url: string, ...flags: string[]) {
  execFileSync("npx", ["tsx", "prisma/seed.ts", ...flags], {
    stdio: "pipe",
    env: { ...process.env, DATABASE_URL: url, DEMO_ENABLED: flags.includes("--demo") ? "1" : "0", STORAGE_DIR: mkdtempSync(path.join(tmpdir(), "aud010-seed-")) },
  });
}

async function counts(url: string): Promise<Record<string, number>> {
  const client = createClient(url);
  try {
    const tables = await client.$queryRaw<{ table_name: string }[]>`select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' and table_name not like '\\_%' order by table_name`;
    const result: Record<string, number> = {};
    for (const { table_name } of tables) {
      const rows = await client.$queryRawUnsafe<{ n: bigint }[]>(`select count(*) as n from "${table_name.replaceAll('"', '""')}"`);
      result[table_name] = Number(rows[0].n);
    }
    return result;
  } finally { await client.$disconnect(); }
}

describe.skipIf(!base || !demo)("seed idempotence", () => {
  it("npm run seed leaves every table unchanged when run a second time", async () => {
    seed(base!);
    const first = await counts(base!);
    expect(Object.values(first).some((n) => n > 0)).toBe(true);
    seed(base!);
    expect(await counts(base!)).toEqual(first);
  }, 180_000);

  it("npm run seed:demo puts the demo company only in the separate demo database and gives identical counts when run twice", async () => {
    const demoUrl = new URL(demo!);
    demoUrl.pathname = `${demoUrl.pathname}_demo`;
    seed(demo!, "--demo");
    const first = await counts(demoUrl.toString());
    expect(first.User).toBeGreaterThan(1);
    expect(first.AgentDefinition).toBeGreaterThanOrEqual(2);
    const realFirst = await counts(demo!);
    seed(demo!, "--demo");
    expect(await counts(demoUrl.toString())).toEqual(first);
    // The base seed modules (built-in agents, hiring fixtures) still fill the real database, as designed;
    // the demo company must not, and a second run must not change it.
    expect(realFirst.Employee).toBe(0);
    expect(realFirst.Department).toBe(0);
    expect(await counts(demo!)).toEqual(realFirst);
  }, 240_000);
});
