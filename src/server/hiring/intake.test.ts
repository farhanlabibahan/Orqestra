import { describe, expect, it } from "vitest";
import { CONSENT_NOTICE_VERSION } from "./consent";
import {
  ALLOWED_UPLOADS, checkUpload, createRateLimiter, ingestText, memoryRateStore, MSG, processIntake, sniffUpload,
  type IntakeDeps, type IntakeInput, type IntakeStore, type IntakeTx,
} from "./intake";

const PDF = ALLOWED_UPLOADS.pdf.mime;
const DOCX = ALLOWED_UPLOADS.docx.mime;
const MB = 1024 * 1024;

describe("checkUpload", () => {
  it("accepts a valid PDF and DOCX", () => {
    expect(checkUpload({ name: "cv.pdf", type: PDF, size: 1000 })).toEqual({ ok: true, ext: "pdf", mime: PDF });
    expect(checkUpload({ name: "CV.DOCX", type: DOCX, size: 1000 })).toEqual({ ok: true, ext: "docx", mime: DOCX });
  });
  it("accepts exactly 5 MB and rejects 10 MB", () => {
    expect(checkUpload({ name: "cv.pdf", type: PDF, size: 5 * MB }).ok).toBe(true);
    expect(checkUpload({ name: "cv.pdf", type: PDF, size: 10 * MB })).toEqual({ ok: false, error: MSG.tooBig });
  });
  it("rejects .exe even with a PDF MIME type", () => {
    expect(checkUpload({ name: "cv.exe", type: PDF, size: 1000 })).toEqual({ ok: false, error: MSG.type });
    expect(checkUpload({ name: "cv.pdf.exe", type: "application/x-msdownload", size: 1000 }).ok).toBe(false);
  });
  it("rejects the wrong MIME type for the extension", () => {
    expect(checkUpload({ name: "cv.pdf", type: "text/plain", size: 1000 }).ok).toBe(false);
    expect(checkUpload({ name: "cv.pdf", type: DOCX, size: 1000 }).ok).toBe(false);
    expect(checkUpload({ name: "cv.docx", type: "application/octet-stream", size: 1000 }).ok).toBe(false);
  });
  it("rejects missing, empty and extensionless files", () => {
    expect(checkUpload(null)).toEqual({ ok: false, error: MSG.noFile });
    expect(checkUpload({ name: "cv.pdf", type: PDF, size: 0 })).toEqual({ ok: false, error: MSG.empty });
    expect(checkUpload({ name: "cv", type: PDF, size: 10 }).ok).toBe(false);
  });
  it("sniffs magic bytes", () => {
    expect(sniffUpload(new TextEncoder().encode("%PDF-1.4 x"), "pdf")).toBe(true);
    expect(sniffUpload(new TextEncoder().encode("MZ-not-a-pdf"), "pdf")).toBe(false);
    expect(sniffUpload(new Uint8Array([0x50, 0x4b, 3, 4]), "docx")).toBe(true);
    expect(sniffUpload(new Uint8Array([1, 2, 3, 4]), "docx")).toBe(false);
  });
});

describe("rate limiter", () => {
  it("allows 5 per hour per IP and refuses the 6th", () => {
    const t = 0;
    const l = createRateLimiter({ now: () => t });
    for (let i = 0; i < 5; i++) expect(l.hit("1.1.1.1").allowed).toBe(true);
    const sixth = l.hit("1.1.1.1");
    expect(sixth.allowed).toBe(false);
    expect(sixth.retryAfterMs).toBeGreaterThan(0);
    expect(l.hit("2.2.2.2").allowed).toBe(true);
  });
  it("lets the IP back in after the hour", () => {
    let t = 1000;
    const l = createRateLimiter({ now: () => t, store: memoryRateStore() });
    for (let i = 0; i < 5; i++) l.hit("ip");
    expect(l.hit("ip").allowed).toBe(false);
    t += 60 * 60 * 1000 + 1;
    expect(l.hit("ip").allowed).toBe(true);
  });
});

// ---- fake store with the same uniqueness rules as the schema ----
function fakeWorld(opts: { failDocument?: boolean } = {}) {
  const w = {
    candidates: new Map<string, { id: string; email: string; name: string; phone?: string }>(),
    applications: [] as { id: string; jobId: string; candidateId: string }[],
    consents: [] as { applicationId: string; noticeVersion: string; purpose: string }[],
    documents: [] as { id: string; applicationId: string; kind: string; text?: string | null; storageKey: string }[],
    chunks: [] as { documentId: string; text: string }[],
    files: new Set<string>(),
    events: [] as string[],
    jobs: new Map<string, { id: string; status: string }>([["job1", { id: "job1", status: "OPEN" }], ["closed", { id: "closed", status: "CLOSED" }]]),
    seq: 0,
  };
  const next = (p: string) => `${p}${++w.seq}`;
  const tx = (): IntakeTx => ({
    upsertCandidate: async (i) => {
      const found = w.candidates.get(i.email);
      if (found) return { id: found.id };
      const row = { id: next("cand"), ...i };
      w.candidates.set(i.email, row);
      return { id: row.id };
    },
    findApplication: async (jobId, candidateId) => w.applications.find((a) => a.jobId === jobId && a.candidateId === candidateId) ?? null,
    createApplication: async (i) => {
      const row = { id: next("app"), jobId: i.jobId, candidateId: i.candidateId };
      w.applications.push(row);
      return { id: row.id };
    },
    createConsent: async (i) => {
      w.consents.push(i);
      return { id: next("con") };
    },
    createDocument: async (i) => {
      if (opts.failDocument) throw new Error("db down");
      const row = { id: next("doc"), applicationId: i.applicationId, kind: i.kind, text: i.text, storageKey: i.storageKey };
      w.documents.push(row);
      return { id: row.id };
    },
  });
  const store: IntakeStore = {
    findJob: async (id) => w.jobs.get(id) ?? null,
    // Roll back by snapshot, as a real transaction would.
    transaction: async (fn) => {
      const snap = { a: [...w.applications], c: [...w.consents], d: [...w.documents], cand: new Map(w.candidates) };
      try {
        return await fn(tx());
      } catch (e) {
        w.applications = snap.a; w.consents = snap.c; w.documents = snap.d; w.candidates = snap.cand;
        throw e;
      }
    },
    saveText: async (documentId, _a, text, chunks) => {
      const d = w.documents.find((x) => x.id === documentId);
      if (d) d.text = text;
      w.chunks = w.chunks.filter((c) => c.documentId !== documentId);
      for (const t of chunks) w.chunks.push({ documentId, text: t });
    },
  };
  return { w, store };
}

function deps(world: ReturnType<typeof fakeWorld>, over: Partial<IntakeDeps> = {}): IntakeDeps {
  let files = 0;
  return {
    store: world.store,
    limiter: createRateLimiter({ now: () => 0 }),
    saveFile: async () => {
      const k = `hiring/f${++files}.pdf`;
      world.w.files.add(k);
      return k;
    },
    removeFile: async (k) => void world.w.files.delete(k),
    extract: async () => "Led a support team of 8 agents. ".repeat(40),
    emit: async (verb, _t, id) => void world.w.events.push(`${verb}:${id}`),
    ...over,
  };
}

const pdfBytes = new TextEncoder().encode("%PDF-1.4 fake");
function input(over: Partial<IntakeInput> & { fields?: Record<string, unknown> } = {}): IntakeInput {
  return {
    fields: { jobId: "job1", name: "Nusrat Jahan", email: "Nusrat@Example.com", consent: true, ...over.fields },
    honeypot: over.honeypot,
    file: over.file === undefined ? { name: "cv.pdf", type: PDF, size: pdfBytes.length, bytes: async () => pdfBytes } : over.file,
    ip: over.ip ?? "9.9.9.9",
  };
}

describe("processIntake", () => {
  it("creates candidate, application, consent, document, chunks and events in one go", async () => {
    const world = fakeWorld();
    const r = await processIntake(deps(world), input({ fields: { note: "Happy to start next month." } }));
    expect(r.ok).toBe(true);
    const { w } = world;
    expect(w.candidates.size).toBe(1);
    expect([...w.candidates.values()][0].email).toBe("nusrat@example.com");
    expect(w.applications).toHaveLength(1);
    expect(w.consents).toEqual([{ applicationId: w.applications[0].id, purpose: "recruitment", noticeVersion: CONSENT_NOTICE_VERSION }]);
    expect(w.documents.map((d) => d.kind).sort()).toEqual(["cover", "resume"]);
    expect(w.chunks.length).toBeGreaterThan(0);
    expect(w.events.map((e) => e.split(":")[0])).toEqual(["application.created", "consent.granted", "document.uploaded"]);
  });

  it("applying twice with the same email to the same job creates one application", async () => {
    const world = fakeWorld();
    const d = deps(world, { limiter: createRateLimiter({ now: () => 0, limit: 50 }) });
    const first = await processIntake(d, input());
    const second = await processIntake(d, input({ fields: { email: "NUSRAT@example.com", name: "N. Jahan" } }));
    expect(first.ok && second.ok).toBe(true);
    if (first.ok && second.ok) {
      expect(second.duplicate).toBe(true);
      expect(second.applicationId).toBe(first.applicationId);
    }
    expect(world.w.applications).toHaveLength(1);
    expect(world.w.consents).toHaveLength(1);
    expect(world.w.documents).toHaveLength(1);
    expect(world.w.files.size).toBe(1); // the duplicate's file was removed
  });

  it("rejects without consent", async () => {
    const world = fakeWorld();
    for (const consent of [false, undefined, "on", "true"]) {
      const r = await processIntake(deps(world), input({ fields: { consent } }));
      expect(r).toEqual({ ok: false, error: MSG.consent });
    }
    expect(world.w.applications).toHaveLength(0);
  });

  it("rejects a filled honeypot without storing anything", async () => {
    const world = fakeWorld();
    const r = await processIntake(deps(world), input({ honeypot: "http://spam.example" }));
    expect(r).toEqual({ ok: false, error: MSG.bot });
    expect(world.w.candidates.size).toBe(0);
    expect(world.w.files.size).toBe(0);
  });

  it("rejects bad fields with a plain message", async () => {
    const world = fakeWorld();
    const r = await processIntake(deps(world), input({ fields: { email: "not-an-email" } }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe("Enter a valid email address.");
    const r2 = await processIntake(deps(world), input({ fields: { name: "  " } }));
    expect(r2.ok).toBe(false);
  });

  it("rejects 10 MB, .exe and wrong MIME before storing", async () => {
    const world = fakeWorld();
    const mk = (name: string, type: string, size: number) => ({ name, type, size, bytes: async () => pdfBytes });
    expect(await processIntake(deps(world), input({ file: mk("cv.pdf", PDF, 10 * MB) }))).toEqual({ ok: false, error: MSG.tooBig });
    expect(await processIntake(deps(world), input({ file: mk("cv.exe", "application/x-msdownload", 100) }))).toEqual({ ok: false, error: MSG.type });
    expect(await processIntake(deps(world), input({ file: mk("cv.pdf", "text/plain", 100) }))).toEqual({ ok: false, error: MSG.type });
    expect(await processIntake(deps(world), input({ file: null }))).toEqual({ ok: false, error: MSG.noFile });
    expect(world.w.files.size).toBe(0);
  });

  it("rejects a file whose bytes are not a PDF", async () => {
    const world = fakeWorld();
    const bad = new TextEncoder().encode("MZ executable");
    const r = await processIntake(deps(world), input({ file: { name: "cv.pdf", type: PDF, size: bad.length, bytes: async () => bad } }));
    expect(r).toEqual({ ok: false, error: MSG.mismatch });
  });

  it("refuses the 6th application from one IP within an hour", async () => {
    const world = fakeWorld();
    const d = deps(world);
    for (let i = 0; i < 5; i++) {
      const r = await processIntake(d, input({ fields: { email: `p${i}@example.com` } }));
      expect(r.ok).toBe(true);
    }
    const sixth = await processIntake(d, input({ fields: { email: "p6@example.com" } }));
    expect(sixth.ok).toBe(false);
    if (!sixth.ok) expect(sixth.error).toBe(MSG.rate);
    expect(world.w.applications).toHaveLength(5);
  });

  it("rejects unknown and closed jobs", async () => {
    const world = fakeWorld();
    expect(await processIntake(deps(world), input({ fields: { jobId: "nope" } }))).toEqual({ ok: false, error: MSG.noJob });
    expect(await processIntake(deps(world), input({ fields: { jobId: "closed" } }))).toEqual({ ok: false, error: MSG.closed });
  });

  it("rolls back and removes the file when the transaction fails, with no stack trace in the message", async () => {
    const world = fakeWorld({ failDocument: true });
    const r = await processIntake(deps(world), input());
    expect(r).toEqual({ ok: false, error: MSG.generic });
    expect(world.w.applications).toHaveLength(0);
    expect(world.w.candidates.size).toBe(0);
    expect(world.w.files.size).toBe(0);
  });

  it("keeps the application when extraction throws: text null and a hand-entry message", async () => {
    const world = fakeWorld();
    const r = await processIntake(deps(world, { extract: async () => { throw new Error("corrupt pdf"); } }), input());
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.text).toBe("failed");
      expect(r.message).toBe(MSG.textFailed);
    }
    expect(world.w.applications).toHaveLength(1);
    expect(world.w.documents.find((d) => d.kind === "resume")?.text ?? null).toBeNull();
    expect(world.w.chunks).toHaveLength(0);
  });

  it("keeps the application when saving text fails", async () => {
    const world = fakeWorld();
    world.store.saveText = async () => { throw new Error("db"); };
    const r = await processIntake(deps(world), input());
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.text).toBe("failed");
    expect(world.w.applications).toHaveLength(1);
  });

  it("flags low-text (scanned) PDFs with the notice", async () => {
    const world = fakeWorld();
    const r = await processIntake(deps(world, { extract: async () => "Arif Khan - CV" }), input());
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.text).toBe("low");
      expect(r.message).toBe(MSG.lowText);
    }
  });

  it("treats empty extraction as failed", async () => {
    const world = fakeWorld();
    const r = await processIntake(deps(world, { extract: async () => "   " }), input());
    if (r.ok) expect(r.text).toBe("failed");
  });
});

describe("ingestText", () => {
  it("chunks long text at 800 with 100 overlap", async () => {
    const world = fakeWorld();
    world.w.documents.push({ id: "d", applicationId: "a", kind: "resume", storageKey: "k" });
    const text = "x".repeat(1700);
    const state = await ingestText({ store: world.store, extract: async () => text }, { id: "d", applicationId: "a", bytes: pdfBytes, ext: "pdf" });
    expect(state).toBe("ok");
    expect(world.w.chunks.map((c) => c.text.length)).toEqual([800, 800, 300]);
  });
});
