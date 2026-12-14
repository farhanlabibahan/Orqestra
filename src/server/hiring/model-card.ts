// Reads the latest evaluation results for the model card (FR-M11-06). Owner: Person C.
// Result files are named <eval>-<YYYY-MM-DD>.json in evals/results; each eval has one writer.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

export type EvalName = "compile" | "evidence" | "bias";
export type LatestResult = { file: string; date: string; data: Record<string, unknown> };

/** Picks the newest file per eval from a list of file names. */
export function newestPerEval(files: string[]): Partial<Record<EvalName, string>> {
  const out: Partial<Record<EvalName, string>> = {};
  for (const f of files.sort()) {
    const m = /^(compile|evidence|bias)-(\d{4}-\d{2}-\d{2})\.json$/.exec(f);
    if (m) out[m[1] as EvalName] = f; // sorted, so the last one wins
  }
  return out;
}

export function resultsDir(): string {
  return path.join(/* turbopackIgnore: true */ process.cwd(), "evals", "results");
}

/** The newest result of each eval, or nothing for an eval that has not run ("not yet measured"). */
export async function latestResults(dir = resultsDir()): Promise<Partial<Record<EvalName, LatestResult>>> {
  let files: string[] = [];
  try {
    files = await readdir(dir);
  } catch {
    return {};
  }
  const out: Partial<Record<EvalName, LatestResult>> = {};
  for (const [name, file] of Object.entries(newestPerEval(files)) as [EvalName, string][]) {
    try {
      const data = JSON.parse(await readFile(path.join(dir, file), "utf8"));
      out[name] = { file, date: file.slice(name.length + 1, -5), data };
    } catch {
      // an unreadable file counts as not measured
    }
  }
  return out;
}
