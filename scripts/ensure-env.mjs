// Fills in the two secrets a local run needs (AUTH_SECRET, CRON_SECRET) when .env lacks them, so a fresh clone starts
// without hand-editing. Never touches values that exist, never runs on a hosted server (Vercel, CI) or in production.
import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";

if (process.env.VERCEL || process.env.CI || process.env.NODE_ENV === "production") process.exit(0);
const file = ".env";
const text = existsSync(file) ? readFileSync(file, "utf8") : "";
const has = (k) => new RegExp(`^\\s*${k}\\s*=\\s*\\S`, "m").test(text) || Boolean(process.env[k]);
const add = [];
if (!has("AUTH_SECRET")) add.push(`AUTH_SECRET=${randomBytes(32).toString("hex")}`);
if (!has("CRON_SECRET")) add.push(`CRON_SECRET=${randomBytes(24).toString("hex")}`);
if (!/^\s*APP_URL\s*=/m.test(text) && !process.env.APP_URL) add.push("APP_URL=http://127.0.0.1:3000");
if (add.length) {
  if (!existsSync(file)) writeFileSync(file, "");
  appendFileSync(file, `${text && !text.endsWith("\n") ? "\n" : ""}${add.join("\n")}\n`);
  console.log(`ensure-env: added ${add.map((l) => l.split("=")[0]).join(", ")} to .env`);
}
