import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("backup command", () => {
  it.each([true, false])("reports dump failure correctly (failure=%s)", (fail) => {
    const root = mkdtempSync(path.join(tmpdir(), "orqestra-backup-test-"));
    try {
      const bin = path.join(root, "bin"); mkdirSync(bin);
      const docker = path.join(bin, "docker");
      writeFileSync(docker, fail ? "#!/bin/sh\nexit 42\n" : "#!/bin/sh\nprintf synthetic-dump\n");
      chmodSync(docker, 0o755);
      const dir = path.join(root, "backups");
      const result = spawnSync("bash", [path.resolve("deploy/backup.sh"), dir], { env: { ...process.env, PATH: `${bin}:/usr/bin:/bin` }, encoding: "utf8" });
      const files = readdirSync(dir);
      if (fail) {
        expect(result.status).toBe(42);
        expect(files).toEqual([]);
      } else {
        expect(result.status).toBe(0);
        expect(files).toHaveLength(1);
        expect(execFileSync("gzip", ["-dc", path.join(dir, files[0])], { encoding: "utf8" })).toBe("synthetic-dump");
      }
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
});
