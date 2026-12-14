import { defineConfig } from "playwright/test";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "agent-studio.spec.ts",
  workers: 1,
  use: { browserName: "chromium", reducedMotion: "reduce", trace: "retain-on-failure" },
});
