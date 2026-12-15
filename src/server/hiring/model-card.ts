// Reads the latest evaluation results for the model card (FR-M11-06). Owner: Person C.
// Reads legacy dated files and newer uniquely named, timestamped evaluation runs.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

export type EvalName = "compile" | "evidence" | "bias";
export type LatestResult = { file: string; date: string; data: Record<string, unknown> };

/** Picks the newest file per eval from a list of file names. */
export function newestPerEval(files: string[]): Partial<Record<EvalName, string>> {
  const out: Partial<Record<EvalName, string>> = {};
  for (const f of files.sort()) {
    const m = /^(compile|evidence|bias)-(\d{4}-\d{2}-\d{2})(?:T\d{2}-\d{2}-\d{2}-\d{3}Z-[0-9a-f-]{36})?\.json$/.exec(f);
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
      if (!data || typeof data !== "object" || Array.isArray(data)) continue;
      out[name] = { file, date: file.slice(name.length + 1, name.length + 11), data };
    } catch {
      // an unreadable file counts as not measured
    }
  }
  return out;
}

export type CompilerResult = { provider: string; model: string; promptVersion: string; validSpecRate: number | null };

/** Historical compiler artifacts can contain several independently labelled reports. */
export function compilerResults(result: LatestResult | undefined): CompilerResult[] {
  if (!result) return [];
  const obj = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  const reports = obj(result.data.reports);
  const entries = Object.keys(reports).length ? Object.values(reports) : [result.data];
  return entries.map((entry) => {
    const report = obj(entry);
    const value = obj(obj(report.scores).validSpec).percent ?? obj(report.metrics).validSpecRate;
    return {
      provider: typeof report.provider === "string" && report.provider ? report.provider : "unknown provider",
      model: typeof report.model === "string" && report.model ? report.model : "unknown model",
      promptVersion: typeof report.promptVersion === "string" && report.promptVersion ? report.promptVersion : "unknown prompt",
      validSpecRate: typeof value === "number" && Number.isFinite(value) ? value : null,
    };
  });
}

/** Keep the latest separately identified run for each provider/model/prompt combination. */
export async function latestCompilerReports(dir = resultsDir()): Promise<(CompilerResult & { date: string })[]> {
  let files: string[];
  try { files = await readdir(dir); } catch { return []; }
  const valid = files.filter((file) => /^compile-\d{4}-\d{2}-\d{2}(?:T\d{2}-\d{2}-\d{2}-\d{3}Z-[0-9a-f-]{36})?\.json$/.test(file)).sort().reverse();
  const seen = new Set<string>();
  const results: (CompilerResult & { date: string })[] = [];
  for (const file of valid) {
    try {
      const data: unknown = JSON.parse(await readFile(path.join(dir, file), "utf8"));
      if (!data || typeof data !== "object" || Array.isArray(data)) continue;
      const date = file.slice("compile-".length, "compile-".length + 10);
      for (const report of compilerResults({ file, date, data: data as Record<string, unknown> })) {
        const key = JSON.stringify([report.provider, report.model, report.promptVersion]);
        if (!seen.has(key)) { seen.add(key); results.push({ ...report, date }); }
      }
    } catch { /* Ignore unreadable artifacts rather than inventing a result. */ }
  }
  return results;
}
