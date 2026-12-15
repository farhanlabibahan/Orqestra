import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { compilerResults, latestCompilerReports, latestResults, newestPerEval } from "./model-card";

describe("model card results", () => {
  it("picks the newest file per eval and ignores other files", () => {
    expect(newestPerEval(["bias-2026-12-01.json", "bias-2026-12-11.json", "evidence-2026-12-05.json", ".gitkeep", "notes.md"])).toEqual({
      bias: "bias-2026-12-11.json",
      evidence: "evidence-2026-12-05.json",
    });
  });
  it("reads the files, and returns nothing for a missing folder", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "res-"));
    await writeFile(path.join(dir, "bias-2026-12-11.json"), JSON.stringify({ pass: true }));
    const r = await latestResults(dir);
    expect(r.bias).toEqual({ file: "bias-2026-12-11.json", date: "2026-12-11", data: { pass: true } });
    expect(r.compile).toBeUndefined();
    expect(await latestResults(path.join(dir, "nope"))).toEqual({});
  });
  it("reads each independently labelled compiler report without conflating providers", () => {
    const result = { file: "compile-2026-12-13.json", date: "2026-12-13", data: { reports: {
      mock: { provider: "mock", model: "mock", promptVersion: "v1", scores: { validSpec: { percent: 80 } } },
      local: { provider: "ollama", model: "local-model", promptVersion: "v2", scores: { validSpec: { percent: 26.67 } } },
    } } };
    expect(compilerResults(result)).toEqual([
      { provider: "mock", model: "mock", promptVersion: "v1", validSpecRate: 80 },
      { provider: "ollama", model: "local-model", promptVersion: "v2", validSpecRate: 26.67 },
    ]);
    expect(compilerResults(undefined)).toEqual([]);
    expect(compilerResults({ ...result, data: { metrics: {} } })[0]).toMatchObject({ provider: "unknown provider", validSpecRate: null });
  });
  it("recognizes timestamped result files and keeps their date", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "res-timestamp-"));
    const file = "compile-2026-12-15T14-30-01-123Z-6e4c2c14-f11b-46b3-a468-12622b12beef.json";
    await writeFile(path.join(dir, file), JSON.stringify({ reports: {} }));
    expect((await latestResults(dir)).compile).toMatchObject({ file, date: "2026-12-15" });
  });
  it("keeps historical local reports while selecting the newer matching mock run", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "res-history-"));
    const report = (provider: string, model: string, percent: number) => ({ provider, model, promptVersion: "v1", scores: { validSpec: { percent } } });
    await writeFile(path.join(dir, "compile-2026-12-13.json"), JSON.stringify({ reports: { a: report("mock", "mock", 70), b: report("ollama", "local", 25) } }));
    await writeFile(path.join(dir, "compile-2026-12-15.json"), JSON.stringify({ reports: { a: report("mock", "mock", 80) } }));
    expect(await latestCompilerReports(dir)).toEqual([
      { provider: "mock", model: "mock", promptVersion: "v1", validSpecRate: 80, date: "2026-12-15" },
      { provider: "ollama", model: "local", promptVersion: "v1", validSpecRate: 25, date: "2026-12-13" },
    ]);
  });
});
