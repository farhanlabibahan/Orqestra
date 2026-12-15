import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { submitSetup } from "./actions";

const stubs = vi.hoisted(() => ({ complete: vi.fn(), ready: vi.fn(), start: vi.fn(), workspace: vi.fn() }));
vi.mock("@/server/org/setup", () => ({ completeSetup: stubs.complete, isSetupComplete: stubs.ready, SetupError: Error }));
vi.mock("@/server/office-bootstrap", async (original) => ({ ...await original<typeof import("@/server/office-bootstrap")>(), isLocalSetup: vi.fn(async () => false) }));
vi.mock("@/server/session", () => ({ startSession: stubs.start }));
vi.mock("@/server/workspace", () => ({ setWorkspace: stubs.workspace }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`Redirect ${path}`); } }));

const configured = "postgresql://boot:testing-only@localhost/orq_setup_fixture";
function form(databaseUrl = configured) {
  const fd = new FormData();
  for (const [k, v] of Object.entries({ databaseUrl, aiProvider: "http", aiUrl: "https://api.openai.com/v1", aiModel: "test", name: "Test company", workStart: "09:30", ownerName: "Setup operator", ownerEmail: "operator@example.test", password: "test-company-long-pass", confirmPassword: "test-company-long-pass" })) fd.set(k, v);
  return fd;
}

describe("first company setup action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("DATABASE_URL", configured);
    stubs.ready.mockResolvedValue(false);
    stubs.complete.mockResolvedValue({ ownerId: "owner", adminEmployeeId: null });
  });
  afterEach(() => vi.unstubAllEnvs());

  it("ignores browser database overrides on a hosted installation", async () => {
    const supplied = "postgresql://other:wrong@127.0.0.1/not-the-app";
    await expect(submitSetup({}, form(supplied))).rejects.toThrow("Redirect /dashboard");
    expect(stubs.complete).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(stubs.complete.mock.calls)).not.toContain(supplied);
  });
  it("passes only the AI settings to company creation and signs in the Super Admin", async () => {
    await expect(submitSetup({}, form())).rejects.toThrow("Redirect /dashboard");
    expect(stubs.complete).toHaveBeenCalledWith(expect.objectContaining({ name: "Test company" }), null, { aiProvider: "http", aiUrl: "https://api.openai.com/v1", aiModel: "test" });
    expect(JSON.stringify(stubs.complete.mock.calls)).not.toContain(configured);
    expect(stubs.start).toHaveBeenCalledWith({ id: "owner", role: "SUPER_ADMIN", locale: "en", authVersion: 0 });
  });
});
