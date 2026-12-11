// C-13: public careers rules. Pure: fake store, no database.
import { describe, expect, it, vi } from "vitest";

vi.mock("@/server/db", () => ({ db: {} }));
vi.mock("@/server/events", () => ({ emit: async () => ({}) }));

import en from "@/messages/en.hiring.json";
import bn from "@/messages/bn.hiring.json";
import { tc } from "@/lib/careers-text";
import { openJobsOnly, publicCriteria, publicError, publicIntakeWith, PUBLIC_SOURCE, toPublicResult } from "./careers";
import { ALLOWED_UPLOADS, createRateLimiter, MSG, type IntakeDeps, type IntakeInput, type IntakeStore } from "./intake";

function world() {
  const apps: { id: string; jobId: string; candidateId: string; source?: string }[] = [];
  const cands = new Map<string, string>();
  const jobs = new Map([["open", "OPEN"], ["draft", "DRAFT"], ["closed", "CLOSED"]]);
  const store: IntakeStore = {
    findJob: async (id) => (jobs.has(id) ? { id, status: jobs.get(id)! } : null),
    transaction: (fn) =>
      fn({
        upsertCandidate: async (i) => {
          if (!cands.has(i.email)) cands.set(i.email, `c${cands.size + 1}`);
          return { id: cands.get(i.email)! };
        },
        findApplication: async (jobId, candidateId) => apps.find((a) => a.jobId === jobId && a.candidateId === candidateId) ?? null,
        createApplication: async (i) => {
          const row = { id: `a${apps.length + 1}`, ...i };
          apps.push(row);
          return { id: row.id };
        },
        createConsent: async () => ({ id: "k" }),
        createDocument: async () => ({ id: `d${apps.length}` }),
      }),
    saveText: async () => {},
  };
  const deps: IntakeDeps = {
    store,
    limiter: createRateLimiter({ now: () => 0 }),
    saveFile: async () => "hiring/x.pdf",
    removeFile: async () => {},
    extract: async () => "Led a support team of 8 agents. ".repeat(10),
    emit: async () => ({}),
  };
  return { apps, deps };
}

const pdf = new TextEncoder().encode("%PDF-1.4 fake");
const input = (fields: Record<string, unknown> = {}, over: Partial<IntakeInput> = {}): IntakeInput => ({
  fields: { jobId: "open", name: "Nusrat Jahan", email: "nusrat@example.com", consent: true, ...fields },
  file: { name: "cv.pdf", type: ALLOWED_UPLOADS.pdf.mime, size: pdf.length, bytes: async () => pdf },
  ip: "1.2.3.4",
  ...over,
});

describe("public criteria", () => {
  it("keeps label and must only, and drops empty or bad rows", () => {
    expect(publicCriteria([{ id: "x", label: " Led a team ", must: true }, { id: "y", label: "" }, null, { label: "Writes", must: "yes" }])).toEqual([
      { label: "Led a team", must: true },
      { label: "Writes", must: false },
    ]);
    expect(publicCriteria("nope")).toEqual([]);
  });
});

describe("open jobs only", () => {
  it("hides draft and closed jobs from the public form", async () => {
    const { deps } = world();
    const s = openJobsOnly(deps.store);
    expect(await s.findJob("open")).toEqual({ id: "open", status: "OPEN" });
    expect(await s.findJob("draft")).toBeNull();
    expect(await s.findJob("closed")).toBeNull();
  });
});

describe("public intake", () => {
  it("stores the application with the careers source and answers with one thank-you, no id", async () => {
    const { apps, deps } = world();
    const r = await publicIntakeWith(deps, input({ source: "admin form" }), "en");
    expect(r).toEqual({ ok: true, message: en["careers.thanks"] });
    expect(apps).toHaveLength(1);
    expect(apps[0].source).toBe(PUBLIC_SOURCE);
  });

  it("gives a repeat application the same answer, so it cannot reveal who applied", async () => {
    const { apps, deps } = world();
    const first = await publicIntakeWith(deps, input(), "bn");
    const again = await publicIntakeWith(deps, input(), "bn");
    expect(again).toEqual(first);
    expect(again).toEqual({ ok: true, message: bn["careers.thanks"] });
    expect(apps).toHaveLength(1);
  });

  it("refuses draft and closed jobs with a plain message", async () => {
    const { apps, deps } = world();
    for (const jobId of ["draft", "closed", "missing"]) {
      expect(await publicIntakeWith(deps, input({ jobId }), "en")).toEqual({ ok: false, error: en["careers.err.closed"] });
    }
    expect(apps).toHaveLength(0);
  });

  it("keeps the honeypot, consent and the 5-per-IP limit", async () => {
    const { apps, deps } = world();
    expect(await publicIntakeWith(deps, input({}, { honeypot: "http://spam" }), "en")).toEqual({ ok: false, error: en["careers.err.generic"] });
    expect(await publicIntakeWith(deps, input({ consent: false }), "en")).toEqual({ ok: false, error: en["careers.err.consent"] });
    for (let i = 0; i < 5; i++) expect((await publicIntakeWith(deps, input({ email: `p${i}@example.com` }), "en")).ok).toBe(true);
    const sixth = await publicIntakeWith(deps, input({ email: "p6@example.com" }), "en");
    expect(sixth.ok).toBe(false);
    if (!sixth.ok) {
      expect(sixth.error).toBe(en["careers.err.rate"]);
      expect(sixth.retryAfterMs).toBeGreaterThan(0);
    }
    expect(apps).toHaveLength(5);
  });

  it("maps field errors to the visitor's words", async () => {
    const { deps } = world();
    expect(await publicIntakeWith(deps, input({ email: "not-an-email" }), "bn")).toEqual({ ok: false, error: bn["careers.err.email"] });
    expect(await publicIntakeWith(deps, input({ name: "" }), "en")).toEqual({ ok: false, error: en["careers.err.name"] });
  });
});

describe("public messages", () => {
  it("has a public wording for every intake message a visitor can hit", () => {
    const internal = [MSG.bot, MSG.generic, MSG.consent, MSG.noFile, MSG.tooBig, MSG.empty, MSG.type, MSG.mismatch, MSG.rate, MSG.noJob, MSG.closed];
    for (const m of internal) {
      const out = publicError(m, "en");
      expect(out).not.toMatch(/candidate/i);
      expect(Object.values(en)).toContain(out);
    }
    expect(publicError("something unexpected", "en")).toBe(en["careers.err.generic"]);
    expect(toPublicResult({ ok: true, applicationId: "secret", duplicate: true, text: "low", message: MSG.lowText }, "en")).toEqual({ ok: true, message: en["careers.thanks"] });
  });

  it("has every English key in Bangla, with the same placeholders", () => {
    const enKeys = Object.keys(en).sort();
    expect(Object.keys(bn).sort()).toEqual(enKeys);
    const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const k of enKeys) expect(holes((bn as Record<string, string>)[k])).toEqual(holes((en as Record<string, string>)[k]));
  });

  it("fills placeholders", () => {
    expect(tc("careers.intro", "en", { org: "Brightwave" })).toBe("Open roles at Brightwave. Read the role, then apply with your résumé.");
    expect(tc("careers.notice", "bn", { version: "v1" })).toContain("v1");
  });
});
