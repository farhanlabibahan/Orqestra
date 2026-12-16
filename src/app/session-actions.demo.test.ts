// Issue #5: the demo company opens as the chosen role entrance, and only when the demo is enabled.
import { beforeEach, describe, expect, it, vi } from "vitest";

const stubs = vi.hoisted(() => ({
  enabled: vi.fn(() => true),
  findUnique: vi.fn(),
  start: vi.fn(),
  setWorkspace: vi.fn(),
}));

vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(`REDIRECT ${to}`); } }));
vi.mock("next/headers", () => ({ headers: vi.fn() }));
vi.mock("@/server/database-config", () => ({ databaseUrl: () => "postgresql://u@localhost:5432/orq" }));
vi.mock("@/server/demo/database-safety", () => ({ verifyDemoDatabases: vi.fn() }));
vi.mock("@/server/demo/ensure", () => ({ ensureDemoData: vi.fn() }));
vi.mock("@/server/demo/seed", () => ({ DEMO_OWNER_EMAIL: "amina.rahman@brightwave.example" }));
vi.mock("@/server/db", () => ({ createClient: () => ({ user: { findUnique: stubs.findUnique }, $disconnect: vi.fn() }), dbForWorkspace: vi.fn() }));
vi.mock("@/server/events", () => ({ emit: vi.fn() }));
vi.mock("@/server/platform/logbook", () => ({ recordLogbookEvent: vi.fn() }));
vi.mock("@/server/org/setup", () => ({ isSetupComplete: vi.fn() }));
vi.mock("@/server/session", () => ({ startSession: stubs.start, endSession: vi.fn() }));
vi.mock("@/server/throttle", () => ({ emailKey: vi.fn(), ipKey: vi.fn(), requestIp: vi.fn(), signInThrottle: vi.fn() }));
vi.mock("@/server/workspace", () => ({ demoEnabled: stubs.enabled, demoDatabaseUrl: (u: string) => `${u}_demo`, setWorkspace: stubs.setWorkspace }));

import { enterDemo } from "./session-actions";

const person = (email: string, role: string) => ({ id: email, email, role, locale: "en", authVersion: 1, active: true });

beforeEach(() => {
  vi.clearAllMocks();
  stubs.enabled.mockReturnValue(true);
  stubs.findUnique.mockImplementation(({ where }: { where: { email: string } }) => {
    const roles: Record<string, string> = {
      "amina.rahman@brightwave.example": "SUPER_ADMIN",
      "rukhsana.parvin@brightwave.example": "ADMIN",
      "rafiq.hasan@brightwave.example": "EMPLOYEE",
    };
    return roles[where.email] ? person(where.email, roles[where.email]) : null;
  });
});

describe("enterDemo", () => {
  it.each([
    ["SUPER_ADMIN", "amina.rahman@brightwave.example", "/dashboard"],
    ["ADMIN", "rukhsana.parvin@brightwave.example", "/dashboard"],
    ["EMPLOYEE", "rafiq.hasan@brightwave.example", "/portal"],
  ])("opens the demo as %s", async (role, email, home) => {
    await expect(enterDemo(role)).rejects.toThrow(`REDIRECT ${home}`);
    expect(stubs.start).toHaveBeenCalledWith(expect.objectContaining({ id: email, role }));
    expect(stubs.setWorkspace).toHaveBeenCalledWith("demo");
  });

  it("falls back to the owner for an unknown or form-data argument", async () => {
    await expect(enterDemo(new FormData())).rejects.toThrow("REDIRECT /dashboard");
    await expect(enterDemo("toString")).rejects.toThrow("REDIRECT /dashboard");
    expect(stubs.start).toHaveBeenCalledTimes(2);
    expect(stubs.start.mock.calls.every(([s]) => s.id === "amina.rahman@brightwave.example")).toBe(true);
  });

  it("does nothing when the demo is not enabled", async () => {
    stubs.enabled.mockReturnValue(false);
    await expect(enterDemo("ADMIN")).rejects.toThrow("REDIRECT /");
    expect(stubs.start).not.toHaveBeenCalled();
  });
});
