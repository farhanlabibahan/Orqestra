import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_JOB, RESUMES } from "../../prisma/fixtures/resumes/data";
import { AiUnavailable } from "./ai/client";
import { mockEvaluate } from "./ai/providers/mock";
import type { EvaluateIn, EvaluateOut } from "./ai/schemas";
import {
  EVIDENCE_MSG, EvidenceError, evaluateApplicationWith, hasActiveConsent, verifyCriterionWith,
  type EvidenceApplication, type EvidenceDeps, type EvidenceStore,
} from "./evidence";
import { coverage, parseEvidenceItems, type EvidenceItem } from "./hiring/evidence-status";

const tanvir = RESUMES.find((r) => r.slug === "02-tanvir-ahmed")!;
// The mock supports a criterion when the first three words of its label appear in a source.
const resumeText = [...tanvir.lines, "Reports weekly on response and resolution times to the head of service."].join("\n");

function memoryStore(app: EvidenceApplication | null) {
  const evaluations = new Map<string, { id: string; applicationId: string; criteria: unknown; row: unknown }>();
  const store: EvidenceStore = {
    loadApplication: async () => app,
    saveEvaluation: async (row) => {
      const id = `ev${evaluations.size + 1}`;
      evaluations.set(id, { id, applicationId: row.applicationId, criteria: row.criteria, row });
      return { id };
    },
    loadEvaluation: async (id) => evaluations.get(id) ?? null,
    updateCriteria: async (id, criteria) => {
      evaluations.get(id)!.criteria = criteria;
    },
  };
  return { store, evaluations };
}

function application(over: Partial<EvidenceApplication> = {}): EvidenceApplication {
  return {
    id: "app1",
    jobTitle: DEMO_JOB.title,
    criteria: DEMO_JOB.criteria,
    candidateName: tanvir.name,
    consents: [{ withdrawnAt: null }],
    documents: [{ id: "doc1", kind: "resume", text: resumeText }],
    ...over,
  };
}

function deps(store: EvidenceStore, evaluate: (i: EvaluateIn) => Promise<EvaluateOut> = async (i) => mockEvaluate(i)) {
  const events: { verb: string; meta?: Record<string, unknown> }[] = [];
  const seen: EvaluateIn[] = [];
  const d: EvidenceDeps = {
    store,
    evaluate: async (i) => {
      seen.push(i);
      return evaluate(i);
    },
    model: () => "mock",
    emit: async (verb, _t, _id, meta) => {
      events.push({ verb, meta });
    },
    now: () => new Date("2026-12-11T10:00:00Z"),
  };
  return { d, events, seen };
}

describe("hasActiveConsent", () => {
  it("needs at least one consent and none withdrawn", () => {
    expect(hasActiveConsent([{ withdrawnAt: null }])).toBe(true);
    expect(hasActiveConsent([])).toBe(false);
    expect(hasActiveConsent([{ withdrawnAt: null }, { withdrawnAt: new Date() }])).toBe(false);
  });
});

describe("evaluateApplicationWith", () => {
  it("refuses an application whose consent was withdrawn (FR-M10-01)", async () => {
    const { store } = memoryStore(application({ consents: [{ withdrawnAt: new Date() }] }));
    const { d, seen } = deps(store);
    await expect(evaluateApplicationWith(d, "app1")).rejects.toThrow(EVIDENCE_MSG.noConsent);
    expect(seen).toHaveLength(0);
  });

  it("refuses when there is no text, or no application", async () => {
    await expect(evaluateApplicationWith(deps(memoryStore(application({ documents: [{ id: "d", kind: "resume", text: null }] })).store).d, "app1")).rejects.toMatchObject({ code: "no_text" });
    await expect(evaluateApplicationWith(deps(memoryStore(null).store).d, "app1")).rejects.toBeInstanceOf(EvidenceError);
  });

  it("sends no name, email or phone to the model (AI-11 contract)", async () => {
    const { store } = memoryStore(application());
    const { d, seen } = deps(store);
    await evaluateApplicationWith(d, "app1");
    const payload = JSON.stringify(seen[0]);
    expect(payload).not.toContain("Tanvir");
    expect(payload).not.toContain("Ahmed");
    expect(payload).not.toContain(tanvir.email);
    expect(payload).not.toContain("1711000002");
    expect(Object.keys(seen[0]).sort()).toEqual(["criteria", "jobTitle", "sources"]);
  });

  it("stores statuses derived by the core with the mock, prompt version and no score", async () => {
    const { store, evaluations } = memoryStore(application());
    const { d, events } = deps(store);
    const { evaluationId } = await evaluateApplicationWith(d, "app1");
    const saved = evaluations.get(evaluationId)!;
    const row = saved.row as Record<string, unknown>;
    expect(row.promptVersion).toBe("evaluate-v1");
    expect(row.model).toBe("mock");
    expect(Object.keys(row).some((k) => /score|rank|recommend/i.test(k))).toBe(false);
    const items = parseEvidenceItems(saved.criteria);
    expect(items).toHaveLength(6);
    // The mock copies its quote from the source, so every supported item is sourced.
    for (const i of items) expect(["SELF_REPORTED", "MISSING"]).toContain(i.status);
    expect(items.find((i) => i.id === "c5")!.status).toBe("SELF_REPORTED");
    expect(coverage(items).sourced).toBe(1);
    expect(events).toEqual([{ verb: "evaluation.created", meta: expect.objectContaining({ evaluationId }) }]);
    expect(JSON.stringify(events)).not.toContain("Freshdesk");
  });

  it("marks a fabricated quote NEEDS_VERIFICATION, never sourced (AI-13)", async () => {
    const { store, evaluations } = memoryStore(application());
    const fabricated = async (i: EvaluateIn): Promise<EvaluateOut> => ({
      summary: "s",
      strengths: [],
      concerns: [],
      questions: [],
      criteria: i.criteria.map((c) => ({ id: c.id, supported: true, quote: "Managed a support team of forty people in Dubai", sourceId: i.sources[0].id })),
    });
    const { d } = deps(store, fabricated);
    const { evaluationId } = await evaluateApplicationWith(d, "app1");
    const items = parseEvidenceItems(evaluations.get(evaluationId)!.criteria);
    expect(items.every((i) => i.status === "NEEDS_VERIFICATION")).toBe(true);
    expect(coverage(items)).toEqual({ sourced: 0, total: 6 });
  });

  it("lets AiUnavailable reach the caller so the page can offer the manual path", async () => {
    const { store, evaluations } = memoryStore(application());
    const { d } = deps(store, async () => {
      throw new AiUnavailable();
    });
    await expect(evaluateApplicationWith(d, "app1")).rejects.toBeInstanceOf(AiUnavailable);
    expect(evaluations.size).toBe(0);
  });
});

describe("verifyCriterionWith (FR-M10-07)", () => {
  let store: EvidenceStore;
  let evaluations: ReturnType<typeof memoryStore>["evaluations"];
  beforeEach(() => {
    ({ store, evaluations } = memoryStore(null));
    const items: EvidenceItem[] = [
      { id: "c1", label: "Leads", must: true, status: "SELF_REPORTED", quote: "Supervised 6 agents", sourceType: "document", sourceId: "doc1", verifiedById: null, verifiedAt: null },
      { id: "c3", label: "Writes", must: false, status: "MISSING", quote: null, sourceType: null, sourceId: null, verifiedById: null, verifiedAt: null },
      { id: "c6", label: "Bangla", must: true, status: "NEEDS_VERIFICATION", quote: "Fluent in Bangla and English.", sourceType: "document", sourceId: "doc1", verifiedById: null, verifiedAt: null },
    ];
    evaluations.set("ev1", { id: "ev1", applicationId: "app1", criteria: items, row: {} });
  });

  it("sets VERIFIED, who and when, and emits the event", async () => {
    const { d, events } = deps(store);
    const out = await verifyCriterionWith(d, "ev1", "c6", "user-9");
    expect(out).toMatchObject({ status: "VERIFIED", verifiedById: "user-9", verifiedAt: "2026-12-11T10:00:00.000Z" });
    const items = parseEvidenceItems(evaluations.get("ev1")!.criteria);
    expect(items.find((i) => i.id === "c6")!.status).toBe("VERIFIED");
    expect(items.find((i) => i.id === "c1")!.status).toBe("SELF_REPORTED");
    expect(coverage(items)).toEqual({ sourced: 2, total: 3 });
    expect(events).toEqual([{ verb: "evaluation.criterion.verified", meta: { applicationId: "app1", criterionId: "c6", from: "NEEDS_VERIFICATION" } }]);
  });

  it("refuses a MISSING criterion and an unknown one", async () => {
    const { d } = deps(store);
    await expect(verifyCriterionWith(d, "ev1", "c3", "u")).rejects.toMatchObject({ code: "not_verifiable" });
    await expect(verifyCriterionWith(d, "ev1", "zz", "u")).rejects.toMatchObject({ code: "not_found" });
    await expect(verifyCriterionWith(d, "nope", "c1", "u")).rejects.toMatchObject({ code: "not_found" });
  });

  it("does nothing the second time", async () => {
    const { d, events } = deps(store);
    await verifyCriterionWith(d, "ev1", "c1", "u1");
    await verifyCriterionWith(d, "ev1", "c1", "u2");
    expect(events).toHaveLength(1);
    expect(parseEvidenceItems(evaluations.get("ev1")!.criteria)[0].verifiedById).toBe("u1");
  });
});

describe("role checks", () => {
  it("evaluateApplication and verifyCriterion refuse Managers and Employees", async () => {
    vi.resetModules();
    const { Forbidden } = await import("./guard");
    vi.doMock("./guard", () => ({
      Forbidden,
      requireRole: async (...roles: string[]) => {
        if (!roles.includes("EMPLOYEE")) throw new Forbidden("role");
        return { id: "m1", role: "EMPLOYEE", locale: "en" };
      },
    }));
    const mod = await import("./evidence");
    await expect(mod.evaluateApplication("app1", "m1")).rejects.toBeInstanceOf(Forbidden);
    await expect(mod.verifyCriterion("ev1", "c1", "m1")).rejects.toBeInstanceOf(Forbidden);
    vi.doUnmock("./guard");
  });
});
