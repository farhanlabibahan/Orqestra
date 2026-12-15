import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { writeEvalResult } from "../../../evals/result-file";
import { latestResults } from "./model-card";

describe("evaluation result preservation", () => {
  it("keeps repeated same-day runs and makes their files readable by the model card", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "orq-eval-results-"));
    try {
      const a = writeEvalResult(dir, "evidence", "2026-12-15", { provider: "mock", run: 1 });
      const b = writeEvalResult(dir, "evidence", "2026-12-15", { provider: "other", run: 2 });
      expect(a).not.toBe(b);
      expect(JSON.parse(await readFile(a, "utf8"))).toEqual({ provider: "mock", run: 1 });
      expect(JSON.parse(await readFile(b, "utf8"))).toEqual({ provider: "other", run: 2 });
      expect((await latestResults(dir)).evidence?.date).toBe("2026-12-15");
    } finally { await rm(dir, { recursive: true, force: true }); }
  });
});
