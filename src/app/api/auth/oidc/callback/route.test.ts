import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ start: vi.fn(), end: vi.fn(), emit: vi.fn(), log: vi.fn(), bind: vi.fn(), complete: vi.fn(), del: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: "flow" }), delete: mocks.del }) }));
vi.mock("next/server", () => ({ connection: vi.fn(), NextResponse: { redirect: (url: URL) => ({ url: url.toString() }) } }));
vi.mock("@/env", () => ({ getEnv: () => ({ APP_URL: "https://app.example.test", AUTH_SECRET: "secret" }) }));
vi.mock("@/server/db", () => ({ db: { user: { findUnique: vi.fn() } } }));
vi.mock("@/server/events", () => ({ emit: mocks.emit }));
vi.mock("@/server/oidc-identity", () => ({ bindOidcIdentity: mocks.bind }));
vi.mock("@/server/platform/logbook", () => ({ recordLogbookEvent: mocks.log }));
vi.mock("@/server/session", () => ({ startSession: mocks.start, endSession: mocks.end }));
vi.mock("@/server/workspace", () => ({ setWorkspace: vi.fn() }));
vi.mock("@/server/throttle", () => ({ ipKey: () => "local", requestIp: () => null, oidcThrottle: { hit: () => ({ allowed: true }) } }));
vi.mock("@/server/oidc", () => ({ FLOW_COOKIE: "oidc", oidcConfig: () => ({ issuer: "https://id.example.test" }), verifyFlow: () => ({ entryRole: "EMPLOYEE" }), completeCallback: mocks.complete }));
import { GET } from "./route";

describe("OIDC callback failure after session issuance", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.complete.mockResolvedValue({ user: { id: "u1", role: "EMPLOYEE", locale: "en", authVersion: 0 }, email: "u@example.test", sub: "sub" });
    mocks.bind.mockResolvedValue(undefined);
    mocks.start.mockResolvedValue(undefined);
    mocks.end.mockResolvedValue(undefined);
    mocks.log.mockResolvedValue(undefined);
  });
  it("revokes the new session when the sign-in audit write fails", async () => {
    mocks.emit.mockRejectedValueOnce(new Error("audit unavailable"));
    const response = await GET({ nextUrl: new URL("https://app.example.test/api/auth/oidc/callback?code=ok&state=ok"), headers: new Headers() } as never);
    expect(mocks.start).toHaveBeenCalledOnce();
    expect(mocks.end).toHaveBeenCalledOnce();
    expect(response.url).toContain("error=sso");
  });
});
