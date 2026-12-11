import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { latestResults, newestPerEval } from "./model-card";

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
});
