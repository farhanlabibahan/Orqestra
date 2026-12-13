import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ role: "RECRUITER" as string | null, evaluate: vi.fn(), latest: vi.fn() }));

vi.mock("@/server/guard", async () => {
  class Forbidden extends Error {}
  return {
    Forbidden,
    requireRole: async (...roles: string[]) => {
      if (!state.role) throw new Forbidden("signed out");
      if (roles.length && !roles.includes(state.role)) throw new Forbidden("role");
      return { id: "u1", role: state.role, locale: "en" };
    },
  };
});
vi.mock("@/server/evidence", async () => {
  const real = await vi.importActual<typeof import("@/server/evidence")>("@/server/evidence");
  return { ...real, evaluateApplication: state.evaluate, getLatestEvaluation: state.latest };
});

import { AiUnavailable } from "@/server/ai/client";
import { GET, POST } from "@/app/api/evaluations/route";
import { EVIDENCE_MSG, EvidenceError } from "@/server/evidence";

const post = (body: unknown) => POST(new Request("http://x/api/evaluations", { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } }));
const get = (q = "?applicationId=a1") => GET(new Request(`http://x/api/evaluations${q}`));

describe("/api/evaluations", () => {
  beforeEach(() => {
    state.role = "RECRUITER";
    state.evaluate.mockReset();
    state.latest.mockReset();
  });

  it("POST runs the check and returns 201", async () => {
    state.evaluate.mockResolvedValue({ evaluationId: "ev1" });
    const r = await post({ applicationId: "a1" });
    expect(r.status).toBe(201);
    expect(await r.json()).toEqual({ ok: true, evaluationId: "ev1" });
    expect(state.evaluate).toHaveBeenCalledWith("a1", "u1");
  });

  it("POST refuses Managers (403) and signed-out callers (401)", async () => {
    state.role = "MANAGER";
    expect((await post({ applicationId: "a1" })).status).toBe(403);
    state.role = null;
    expect((await post({ applicationId: "a1" })).status).toBe(401);
    expect(state.evaluate).not.toHaveBeenCalled();
  });

  it("POST maps withdrawn consent to 409 and AI outage to 503, with plain messages", async () => {
    state.evaluate.mockRejectedValueOnce(new EvidenceError(EVIDENCE_MSG.noConsent, "no_consent"));
    const a = await post({ applicationId: "a1" });
    expect(a.status).toBe(409);
    expect((await a.json()).error).toBe(EVIDENCE_MSG.noConsent);
    state.evaluate.mockRejectedValueOnce(new AiUnavailable());
    const b = await post({ applicationId: "a1" });
    expect(b.status).toBe(503);
    expect(await b.json()).toMatchObject({ aiUnavailable: true });
  });

  it("POST rejects a bad body and hides unexpected errors", async () => {
    expect((await post({})).status).toBe(400);
    state.evaluate.mockRejectedValueOnce(new Error("db exploded at line 42"));
    const r = await post({ applicationId: "a1" });
    expect(r.status).toBe(500);
    expect(JSON.stringify(await r.json())).not.toContain("line 42");
  });

  it("GET returns the latest review for a Manager, 404 when none, 400 without an id", async () => {
    state.role = "MANAGER";
    state.latest.mockResolvedValueOnce({ id: "ev1", criteria: [] });
    const r = await get();
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, evaluation: { id: "ev1", criteria: [] } });
    state.latest.mockResolvedValueOnce(null);
    expect((await get()).status).toBe(404);
    expect((await get("")).status).toBe(400);
  });
});
