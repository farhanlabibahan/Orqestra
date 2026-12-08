// Seed index (Plan section 13). Owner: Person A. Imports one file per person.
import { seedAgents } from "./seed/agents";
import { seedHiring } from "./seed/hiring";
import { seedHr } from "./seed/hr";

const demo = process.argv.includes("--demo");

async function main() {
  await seedHr(demo);
  await seedAgents();
  await seedHiring();
  console.log(`Seed complete. Demo flag: ${demo}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
