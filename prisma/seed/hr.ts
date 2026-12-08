// HR seed (Owner: Person A). The 40-person Brightwave Studio company (people, departments, leave
// types, holidays, 90 days of attendance, leave requests and one leaver) lives in
// src/server/demo/seed.ts. It wipes the tables it fills, so it only ever runs against the
// separate "<database>_demo" database, never the real one: `npm run seed:demo` calls
// scripts/demo-setup.ts, which creates that database, migrates it and fills it.
import { execSync } from "node:child_process";

export async function seedHr(demo = false): Promise<void> {
  if (!demo) {
    console.log("HR seed: nothing to add to the real database (it starts empty on purpose). Use `npm run seed:demo` for the demo company.");
    return;
  }
  execSync("npx tsx scripts/demo-setup.ts", { stdio: "inherit" });
}
