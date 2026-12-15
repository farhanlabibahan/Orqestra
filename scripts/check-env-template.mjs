import { readFileSync } from "node:fs";

try {
  const template = readFileSync(process.argv[2] ?? ".env.example", "utf8");
  const documentation = readFileSync(process.argv[3] ?? "docs/deploy.md", "utf8");
  const names = [...template.matchAll(/^([A-Z][A-Z0-9_]*)=/gm)].map((match) => match[1]);
  const required = ["DATABASE_URL", "AUTH_SECRET", "CRON_SECRET", "APP_URL"];
  const errors = [
    ...required.filter((name) => !names.includes(name)).map((name) => `Missing template variable: ${name}`),
    ...names.filter((name) => !documentation.includes(`\`${name}\``)).map((name) => `Not documented in docs/deploy.md: ${name}`),
  ];
  if (errors.length) throw new Error(errors.join("\n"));
  console.log(`Environment template: ${names.length} variables documented`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
