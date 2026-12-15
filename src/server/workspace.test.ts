import { afterEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getWorkspace, demoEnabled, setWorkspace } from "./workspace";

const globalWorkspace = globalThis as unknown as { __orqWorkspace?: "real" | "demo" };
afterEach(() => { vi.unstubAllEnvs(); delete globalWorkspace.__orqWorkspace; });

describe("demo workspace policy", () => {
  it.each([
    ["production", "1", false], ["test", "1", false], ["development", "0", false],
    ["development", "", false], ["development", "1", true],
  ])("requires development and explicit opt-in (%s, %s)", (nodeEnv, flag, expected) => {
    vi.stubEnv("NODE_ENV", nodeEnv); vi.stubEnv("DEMO_ENABLED", flag);
    expect(demoEnabled()).toBe(expected);
  });
  it("ignores stale global state and attempted switches when disabled", () => {
    vi.stubEnv("NODE_ENV", "production"); vi.stubEnv("DEMO_ENABLED", "1");
    globalWorkspace.__orqWorkspace = "demo";
    expect(getWorkspace()).toBe("real");
    setWorkspace("demo");
    expect(getWorkspace()).toBe("real");
  });
  it("does not restore a persisted demo workspace after a restart", () => {
    const dir = mkdtempSync(join(tmpdir(), "orqestra-workspace-test-"));
    try {
      vi.stubEnv("STORAGE_DIR", dir); vi.stubEnv("NODE_ENV", "development"); vi.stubEnv("DEMO_ENABLED", "1");
      writeFileSync(join(dir, ".workspace"), "demo");
      delete globalWorkspace.__orqWorkspace;
      expect(getWorkspace()).toBe("real");
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
