// Seed index (Plan section 13). Owner: Person A. It imports the three seed files
// once they exist (Phase 1). Phase 0: prints what it would seed and exits.
const demo = process.argv.includes("--demo");

async function main() {
  console.log(`Seed not yet populated (Phase 0). Demo flag: ${demo}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
