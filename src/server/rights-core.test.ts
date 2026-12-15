import { describe, expect, it } from "vitest";
import { anonEmail } from "@/lib/retention";
import {
  anonymiseWithStore, buildExportBundle, isSensitiveNote, planAnonymisation, runRetentionWithStore,
  type AnonymisationPlan, type AnonymisationSnapshot, type AnonymisationStore, type ExportSource, type RetentionStore,
} from "./rights-core";
import type { RetentionApplication } from "@/lib/retention";

// Rows shaped like prisma/seed/hiring.ts: resume per application, one evaluation with quotes.
const d = (s: string) => new Date(s);
const criteria = [
  { id: "k1", label: "Supervised agents", must: true, status: "SELF_REPORTED", quote: "Supervised 6 agents and ran daily briefings.", sourceType: "document", sourceId: "doc-1", verifiedById: null, verifiedAt: null },
  { id: "k2", label: "Bangla", must: false, status: "MISSING", quote: null, sourceType: null, sourceId: null, verifiedById: null, verifiedAt: null },
];

function app(id: string, candidateId: string, over: Partial<ExportSource["applications"][number]> = {}): ExportSource["applications"][number] {
  return {
    id, jobId: "job-1", jobTitle: "Support Lead", candidateId, stage: "REJECTED", stageChangedAt: d("2025-01-01T00:00:00Z"), source: "seed",
    rejectionReason: "Not enough experience, called Tanvir", createdAt: d("2024-12-01T00:00:00Z"),
    documents: [{ id: `doc-${id}`, kind: "resume", filename: "tanvir-ahmed.pdf", mime: "application/pdf", text: "Tanvir Ahmed resume text", createdAt: d("2024-12-01T00:00:00Z") }],
    consents: [{ id: `con-${id}`, purpose: "recruitment", noticeVersion: "v1", grantedAt: d("2024-12-01T00:00:00Z"), withdrawnAt: null }],
    evaluations: [{ id: `ev-${id}`, model: "fixture", promptVersion: "v1", summary: "Strong on support", strengths: ["a"], concerns: ["b"], questions: ["c"], criteria, createdAt: d("2024-12-02T00:00:00Z") }],
    scorecards: [
      { id: `sc-${id}`, ratings: { a: 3 }, recommendation: 3, notes: "Good communicator", createdAt: d("2024-12-03T00:00:00Z") },
      { id: `sc2-${id}`, ratings: { a: 1 }, recommendation: 1, notes: "[sensitive] relative of a director", createdAt: d("2024-12-03T00:00:00Z") },
    ],
    interviews: [{ id: `iv-${id}`, scheduledAt: d("2024-12-05T00:00:00Z"), interviewerIds: ["u1", "u2"], mode: "video", notes: "[internal] flagged" }],
    offer: null,
    ...over,
  };
}

const source = (): ExportSource => ({
  candidate: { id: "c1", name: "Tanvir Ahmed", email: "tanvir@example.com", phone: "+8801700000000", createdAt: d("2024-12-01T00:00:00Z") },
  applications: [app("a1", "c1"), app("a2", "c1", { jobId: "job-2", stage: "INTERVIEW" }), app("x1", "c-other")],
  events: [
    { at: d("2025-01-01T00:00:00Z"), verb: "application.stage_changed", subjectId: "a1", meta: { from: "SCREEN", to: "REJECTED", note: "private staff text" } },
    { at: d("2024-12-01T00:00:00Z"), verb: "application.created", subjectId: "a1", meta: { jobId: "job-1" } },
    { at: d("2024-12-01T00:00:00Z"), verb: "application.created", subjectId: "x1", meta: {} },
  ],
});

describe("export bundle", () => {
  const now = d("2026-12-09T00:00:00Z");
  it("has candidate, documents, consents, evaluations, scorecards, interviews and stage history", () => {
    const b = buildExportBundle(source(), "candidate", now);
    expect(b.candidate.email).toBe("tanvir@example.com");
    const a = b.applications[0] as Record<string, unknown[]>;
    for (const k of ["documents", "consents", "evaluations", "scorecards", "interviews"]) expect(a[k].length).toBeGreaterThan(0);
    expect(b.stageHistory.map((e) => e.event)).toEqual(["application.created", "application.stage_changed"]);
  });
  it("never includes another candidate's data", () => {
    const text = JSON.stringify(buildExportBundle(source(), "candidate", now));
    expect(text).not.toContain("x1");
    expect(b(text).applications).toHaveLength(2);
  });
  it("excludes sensitive notes, staff ids and free-text event meta", () => {
    const text = JSON.stringify(buildExportBundle(source(), "application", now));
    expect(text).not.toContain("relative of a director");
    expect(text).not.toContain("flagged");
    expect(text).not.toContain("private staff text");
    expect(text).not.toContain("u1");
    expect(text).toContain("Good communicator");
  });
  it("lists files by filename and does not embed content or storage keys", () => {
    const text = JSON.stringify(buildExportBundle({ ...source(), applications: [app("a1", "c1")] }, "application", now));
    expect(text).toContain("tanvir-ahmed.pdf");
    expect(text).not.toContain("storageKey");
  });
  it("detects sensitive markers", () => {
    expect(isSensitiveNote("[Internal] x")).toBe(true);
    expect(isSensitiveNote("fine")).toBe(false);
    expect(isSensitiveNote(null)).toBe(false);
  });
});
const b = (t: string) => JSON.parse(t) as { applications: unknown[] };

// In-memory store that applies plans like the database wrapper does.
function memoryStore() {
  const state = {
    candidate: { id: "c1", email: "tanvir@example.com", name: "Tanvir Ahmed", phone: "+8801700000000" as string | null },
    apps: [{ id: "a1", rejectionReason: "Not enough experience, called Tanvir" as string | null }, { id: "a2", rejectionReason: "withdrawn_by_candidate" as string | null }],
    docs: [{ id: "d1", storageKey: "hiring/1.pdf", text: "resume" as string | null }, { id: "d2", storageKey: "hiring/2.pdf", text: "resume2" as string | null }],
    chunks: 5,
    evals: [{ id: "e1", summary: "x", criteria: criteria as unknown }],
    stageEvents: 4,
    files: new Set(["hiring/1.pdf", "hiring/2.pdf"]),
    applyCalls: 0,
  };
  const store: AnonymisationStore = {
    snapshot: async (id) => id !== state.candidate.id ? null : ({
      candidate: { ...state.candidate }, applications: state.apps.map((a) => ({ ...a })),
      documents: state.docs.map((x) => ({ id: x.id, storageKey: x.storageKey })),
      evaluations: state.evals.map((e) => ({ id: e.id, criteria: e.criteria })), scorecardIds: ["s1"], interviewIds: ["i1"], offerIds: [],
    } satisfies AnonymisationSnapshot),
    apply: async (p: AnonymisationPlan) => {
      state.applyCalls += 1;
      state.chunks = 0;
      for (const x of state.docs) { x.text = null; x.storageKey = ""; }
      for (const r of p.applicationReasons) state.apps.find((a) => a.id === r.id)!.rejectionReason = r.rejectionReason;
      for (const e of p.evaluations) { const t = state.evals.find((v) => v.id === e.id)!; t.summary = e.summary; t.criteria = e.criteria; }
      state.candidate = { ...state.candidate, ...p.candidate };
      return true;
    },
    deletePending: async () => { const count = state.files.size; state.files.clear(); return count; },
  };
  return { state, store };
}

describe("anonymisation", () => {
  it("replaces identity, removes files, text and chunks, keeps stage history and counts", async () => {
    const { state, store } = memoryStore();
    const r = await anonymiseWithStore(store, "c1");
    expect(r).toEqual({ candidateId: "c1", alreadyAnonymised: false, applications: 2, documents: 2, filesDeleted: 2 });
    expect(state.candidate).toEqual({ id: "c1", name: "Anonymised candidate", email: anonEmail("c1"), phone: null });
    expect(state.files.size).toBe(0);
    expect(state.docs.every((x) => x.text === null && x.storageKey === "")).toBe(true);
    expect(state.chunks).toBe(0);
    expect(state.stageEvents).toBe(4);
    expect(state.apps).toHaveLength(2);
    expect(state.evals[0].summary).toBe("Removed");
  });
  it("wipes quotes and keeps criterion status; keeps reason codes, removes free-text reasons", async () => {
    const { state, store } = memoryStore();
    await anonymiseWithStore(store, "c1");
    expect(JSON.stringify(state.evals[0].criteria)).not.toContain("Supervised 6 agents");
    expect((state.evals[0].criteria as { status: string }[]).map((c) => c.status)).toEqual(["SELF_REPORTED", "MISSING"]);
    expect(state.apps.map((a) => a.rejectionReason)).toEqual(["Removed", "withdrawn_by_candidate"]);
  });
  it("leaves no personal value anywhere in the plan or state", async () => {
    const { state, store } = memoryStore();
    await anonymiseWithStore(store, "c1");
    const text = JSON.stringify(state);
    for (const pii of ["Tanvir", "tanvir@example.com", "+8801700000000", "resume"]) expect(text).not.toContain(pii);
  });
  it("is idempotent: a second run changes nothing and reports already anonymised", async () => {
    const { state, store } = memoryStore();
    await anonymiseWithStore(store, "c1");
    const before = JSON.stringify(state);
    const r = await anonymiseWithStore(store, "c1");
    expect(r?.alreadyAnonymised).toBe(true);
    expect(state.applyCalls).toBe(1);
    expect(JSON.stringify(state)).toBe(before);
  });
  it("returns null for an unknown candidate", async () => {
    expect(await anonymiseWithStore(memoryStore().store, "nope")).toBeNull();
  });
  it("placeholder emails are unique per candidate", () => {
    expect(anonEmail("a")).not.toBe(anonEmail("b"));
  });
  it("a failed apply leaves the candidate identifiable so the run can be repeated, and does not delete files", async () => {
    const { state, store } = memoryStore();
    const failing: AnonymisationStore = { ...store, apply: async () => { throw new Error("db down"); } };
    await expect(anonymiseWithStore(failing, "c1")).rejects.toThrow("db down");
    expect(state.candidate.email).toBe("tanvir@example.com");
    expect(state.files.size).toBe(2);
    expect((await anonymiseWithStore(store, "c1"))?.alreadyAnonymised).toBe(false);
  });
  it("skips blank storage keys", () => {
    const p = planAnonymisation({ candidate: { id: "c", email: "a@b.c", name: "n", phone: null }, applications: [], documents: [{ id: "d", storageKey: "" }], evaluations: [], scorecardIds: [], interviewIds: [], offerIds: [] });
    expect(p.fileKeys).toEqual([]);
  });
});

describe("retention run", () => {
  const now = d("2026-12-09T00:00:00Z");
  const row = (applicationId: string, candidateId: string, o: Partial<RetentionApplication> = {}): RetentionApplication => ({
    applicationId, candidateId, candidateEmail: `${candidateId}@example.com`, stage: "REJECTED", stageChangedAt: d("2025-01-01T00:00:00Z"), withdrawnAt: null, ...o,
  });
  function retentionStore(rows: RetentionApplication[]) {
    const done: string[] = [];
    const store: RetentionStore = {
      listApplications: async () => rows.filter((r) => !done.includes(r.candidateId)).map((r) => r),
      anonymiseCandidate: async (id) => { done.push(id); return { candidateId: id, alreadyAnonymised: false, applications: 1, documents: 1, filesDeleted: 1 }; },
    };
    return { store, done };
  }
  it("returns considered and anonymised counts", async () => {
    const { store, done } = retentionStore([
      row("a1", "c1"), row("a2", "c2", { stage: "SCREEN" }), row("a3", "c3", { stage: "SCREEN", withdrawnAt: d("2026-11-01T00:00:00Z") }),
      row("a4", "c4", { stageChangedAt: d("2026-06-01T00:00:00Z") }),
    ]);
    expect(await runRetentionWithStore(store, now)).toEqual({ considered: 4, anonymised: 2, candidates: 2 });
    expect(done.sort()).toEqual(["c1", "c3"]);
  });
  it("a second run does nothing", async () => {
    const rows = [row("a1", "c1")];
    const { store } = retentionStore(rows);
    await runRetentionWithStore(store, now);
    expect(await runRetentionWithStore(store, now)).toEqual({ considered: 0, anonymised: 0, candidates: 0 });
  });
  it("does not count candidates the store reports as already anonymised", async () => {
    const store: RetentionStore = { listApplications: async () => [row("a1", "c1")], anonymiseCandidate: async (id) => ({ candidateId: id, alreadyAnonymised: true, applications: 1, documents: 0, filesDeleted: 0 }) };
    expect((await runRetentionWithStore(store, now)).anonymised).toBe(0);
  });
});
