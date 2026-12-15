import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

/** Exclusive, uniquely named result files preserve every run, including repeated runs on the same day. */
export function writeEvalResult(dir: string, kind: "compile" | "evidence" | "bias", day: string, data: unknown): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error("Invalid evaluation date");
  mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const file = path.join(dir, `${kind}-${day}T${stamp.slice(11)}-${randomUUID()}.json`);
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`, { flag: "wx" });
  return file;
}
