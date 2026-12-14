import { describe, expect, it } from "vitest";
import { aiEnvironment, SetupConnectionsSchema } from "./setup-connections";

const endpoint = { aiProvider: "http", aiUrl: "https://example.test/v1", aiModel: "test-model" } as const;

describe("first-run service connections", () => {
  it("routes agent and hiring calls through the saved endpoint and model", () => {
    const config = SetupConnectionsSchema.parse(endpoint);
    expect(aiEnvironment(config, { AI_SERVICE_TOKEN: "server-only" })).toMatchObject({
      AI_PROVIDER: "http", AI_SERVICE_URL: "https://example.test/v1",
      AI_MODEL_COMPILE: "test-model", AI_MODEL_CRITERIA: "test-model", AI_MODEL_EVALUATE: "test-model",
    });
    expect(config).not.toHaveProperty("AI_SERVICE_TOKEN");
  });
  it.each(["file:///private/data", "https://user:pass@example.test", "https://example.test/?token=secret", "https://example.test/#secret"])("rejects unsafe AI URL %s", (aiUrl) => {
    expect(SetupConnectionsSchema.safeParse({ ...endpoint, aiUrl }).success).toBe(false);
  });
  it("offers server configuration and local mock with no endpoint", () => {
    const env = { AI_PROVIDER: "ollama" };
    expect(aiEnvironment(SetupConnectionsSchema.parse({ aiProvider: "configured", aiUrl: "", aiModel: "" }), env)).toBe(env);
    expect(aiEnvironment(SetupConnectionsSchema.parse({ aiProvider: "mock", aiUrl: "", aiModel: "" }), env).AI_PROVIDER).toBe("mock");
  });
});
