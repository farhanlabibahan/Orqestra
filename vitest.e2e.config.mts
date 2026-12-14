import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Browser tests against a running app. `npm run e2e` prepares a throwaway database and a dev server first.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { environment: "node", include: ["e2e/**/*.spec.ts"], exclude: ["e2e/agent-studio.spec.ts"], testTimeout: 90_000, hookTimeout: 90_000, fileParallelism: false },
});
