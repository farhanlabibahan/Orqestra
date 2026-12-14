// Application intake (FR-M9-04..07, FR-M9-08). Pure logic: stores, clock, files and extractor are injected,
// so unit tests need no database. The database-backed wiring is in intake-server.ts.
import { z } from "zod";
import { chunkText } from "@/server/chunks";
import { CONSENT_NOTICE_VERSION, CONSENT_PURPOSE } from "./consent";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_NOTE_CHARS = 4000;
export const LOW_TEXT_CHARS = 100;
export const IP_LIMIT = 5;
export const IP_WINDOW_MS = 60 * 60 * 1000;

export const MSG = {
  generic: "We could not save this application. Please try again.",
  bot: "We could not accept this submission.",
  consent: "Tick the box to confirm the candidate agrees to the consent notice.",
  noFile: "Attach a résumé as a PDF or DOCX file.",
  tooBig: "The file is larger than 5 MB. Attach a smaller file.",
  empty: "The file is empty. Attach a different file.",
  type: "Only PDF and DOCX files are accepted.",
  mismatch: "The file does not look like a real PDF or DOCX. Attach a different file.",
  rate: "Too many applications from this connection. Try again in an hour.",
  noJob: "This job could not be found.",
  closed: "This job is closed. Applications cannot be added.",
  duplicate: "This person has already applied to this job. The existing application is shown.",
  textFailed: "Text could not be read. Add it by hand.",
  lowText: "Very little text was found. This may be a scanned PDF. Paste the text to improve the review.",
} as const;

// ---- upload checks ----

export const ALLOWED_UPLOADS = {
  pdf: { mime: "application/pdf" },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
} as const;
export type UploadExt = keyof typeof ALLOWED_UPLOADS;

export type UploadCheck = { ok: true; ext: UploadExt; mime: string } | { ok: false; error: string };

export function extensionOf(name: string): string {
  const i = name.lastIndexOf(".");
  return i < 0 ? "" : name.slice(i + 1).toLowerCase();
}

/** Allow-list on extension and MIME type, plus the size limit. Runs before the file body is read. */
export function checkUpload(file: { name: string; type: string; size: number } | null | undefined): UploadCheck {
  if (!file || !file.name) return { ok: false, error: MSG.noFile };
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: MSG.tooBig };
  if (file.size === 0) return { ok: false, error: MSG.empty };
  const ext = extensionOf(file.name);
  if (ext !== "pdf" && ext !== "docx") return { ok: false, error: MSG.type };
  if (file.type !== ALLOWED_UPLOADS[ext].mime) return { ok: false, error: MSG.type };
  return { ok: true, ext, mime: ALLOWED_UPLOADS[ext].mime };
}

/** Checks the first bytes match the claimed type (%PDF- or a zip header for DOCX). */
export function sniffUpload(bytes: Uint8Array, ext: UploadExt): boolean {
  if (ext === "pdf") return bytes.length >= 5 && String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-";
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

// ---- field validation ----

export const applicationFieldsSchema = z.object({
  jobId: z.string().trim().min(1),
  name: z.string().trim().min(1, "Enter the candidate's name.").max(120, "The name is too long."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(200, "The email is too long.")
    .pipe(z.email("Enter a valid email address.")),
  phone: z
    .string()
    .trim()
    .max(30)
    .regex(/^[+\d][\d\s\-()]{4,}$/, "Enter a valid phone number, or leave it empty.")
    .optional()
    .or(z.literal("").transform(() => undefined)),
  note: z
    .string()
    .trim()
    .max(MAX_NOTE_CHARS, `The cover note must be under ${MAX_NOTE_CHARS} characters.`)
    .optional()
    .or(z.literal("").transform(() => undefined)),
  consent: z.literal(true, { error: MSG.consent }),
  source: z.string().trim().max(60).optional(),
});
export type ApplicationFields = z.infer<typeof applicationFieldsSchema>;

// ---- per-IP limiter (FR-M9-05, NFR-05) ----

export interface RateStore {
  /** Timestamps (ms) of earlier hits for the key within the window. */
  get(key: string, since: number): number[];
  add(key: string, at: number, windowStart: number): void;
}

export function memoryRateStore(maxKeys = 4096): RateStore {
  const hits = new Map<string, number[]>();
  const prune = (key: string, since: number) => {
    const active = (hits.get(key) ?? []).filter((t) => t > since);
    if (active.length === 0) hits.delete(key);
    else hits.set(key, active);
    return active;
  };
  return {
    get: prune,
    add: (key, at, since) => {
      const active = prune(key, since);
      if (!hits.has(key) && hits.size >= maxKeys) {
        for (const k of hits.keys()) {
          prune(k, since);
          if (hits.size < maxKeys) break;
        }
        if (hits.size >= maxKeys) {
          const oldest = hits.keys().next().value;
          if (oldest !== undefined) hits.delete(oldest);
        }
      }
      hits.delete(key);
      hits.set(key, [...active, at]);
    },
  };
}

export function createRateLimiter(opts: { store?: RateStore; limit?: number; windowMs?: number; now?: () => number } = {}) {
  const store = opts.store ?? memoryRateStore();
  const limit = opts.limit ?? IP_LIMIT;
  const windowMs = opts.windowMs ?? IP_WINDOW_MS;
  const now = opts.now ?? Date.now;
  return {
    /** Records a hit and says whether it is allowed. A refused hit is not recorded. */
    hit(key: string): { allowed: boolean; retryAfterMs: number } {
      const t = now();
      const since = t - windowMs;
      const recent = store.get(key, since);
      if (recent.length >= limit) return { allowed: false, retryAfterMs: Math.max(0, Math.min(...recent) + windowMs - t) };
      store.add(key, t, since);
      return { allowed: true, retryAfterMs: 0 };
    },
  };
}
export type RateLimiter = ReturnType<typeof createRateLimiter>;

// ---- the transaction (FR-M9-06) ----

export type IntakeTx = {
  upsertCandidate(i: { email: string; name: string; phone?: string }): Promise<{ id: string }>;
  findApplication(jobId: string, candidateId: string): Promise<{ id: string } | null>;
  createApplication(i: { jobId: string; candidateId: string; source?: string }): Promise<{ id: string }>;
  createConsent(i: { applicationId: string; purpose: string; noticeVersion: string }): Promise<{ id: string }>;
  createDocument(i: {
    applicationId: string; kind: "resume" | "cover"; filename: string; mime: string; storageKey: string; text?: string | null;
  }): Promise<{ id: string }>;
};

export type IntakeStore = {
  findJob(id: string): Promise<{ id: string; status: string } | null>;
  transaction<T>(fn: (tx: IntakeTx) => Promise<T>): Promise<T>;
  /** Stores extracted text on a document and replaces its chunks. */
  saveText(documentId: string, applicationId: string, text: string | null, chunks: string[]): Promise<void>;
};

export type IntakeDeps = {
  store: IntakeStore;
  limiter: RateLimiter;
  saveFile(bytes: Uint8Array, ext: UploadExt): Promise<string>;
  removeFile(key: string): Promise<void>;
  extract(bytes: Uint8Array, ext: UploadExt): Promise<string | null>;
  emit(verb: "application.created" | "consent.granted" | "document.uploaded", subjectType: string, subjectId: string, meta?: Record<string, unknown>): Promise<unknown>;
};

export type IntakeInput = {
  fields: Record<string, unknown>;
  honeypot?: string;
  file: { name: string; type: string; size: number; bytes: () => Promise<Uint8Array> } | null;
  ip: string;
};

export type TextState = "ok" | "low" | "failed";
export type IntakeResult =
  | { ok: true; applicationId: string; duplicate: boolean; text: TextState; message?: string }
  | { ok: false; error: string; retryAfterMs?: number };

export function textStateOf(text: string | null | undefined): TextState {
  if (text == null || text.trim() === "") return "failed";
  return text.trim().length < LOW_TEXT_CHARS ? "low" : "ok";
}

/** Stores extracted text and chunks for a document. Never throws: a failure leaves text null. */
export async function ingestText(
  deps: Pick<IntakeDeps, "store" | "extract">,
  doc: { id: string; applicationId: string; bytes: Uint8Array; ext: UploadExt },
): Promise<TextState> {
  let text: string | null = null;
  try {
    text = await deps.extract(doc.bytes, doc.ext);
  } catch {
    text = null;
  }
  const clean = text && text.trim() ? text.trim() : null;
  try {
    await deps.store.saveText(doc.id, doc.applicationId, clean, clean ? chunkText(clean) : []);
  } catch {
    return "failed";
  }
  return textStateOf(clean);
}

export async function processIntake(deps: IntakeDeps, input: IntakeInput): Promise<IntakeResult> {
  // 1. Honeypot: a real person never sees this field.
  if (input.honeypot && input.honeypot.trim() !== "") return { ok: false, error: MSG.bot };

  // 2. Fields, then consent (named message), then the file.
  const consentOn = input.fields.consent === true;
  if (!consentOn) return { ok: false, error: MSG.consent };
  const parsed = applicationFieldsSchema.safeParse(input.fields);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? MSG.generic };
  const fields = parsed.data;

  const check = checkUpload(input.file);
  if (!check.ok) return check;

  // 3. Per-IP limit.
  const rate = deps.limiter.hit(input.ip);
  if (!rate.allowed) return { ok: false, error: MSG.rate, retryAfterMs: rate.retryAfterMs };

  // 4. Job.
  const job = await deps.store.findJob(fields.jobId);
  if (!job) return { ok: false, error: MSG.noJob };
  if (job.status === "CLOSED") return { ok: false, error: MSG.closed };

  // 5. File body, with a magic-byte check.
  const bytes = await input.file!.bytes();
  if (bytes.length > MAX_UPLOAD_BYTES) return { ok: false, error: MSG.tooBig };
  if (!sniffUpload(bytes, check.ext)) return { ok: false, error: MSG.mismatch };

  // 6. One transaction.
  let storageKey: string | null = null;
  let outcome: { applicationId: string; resumeId: string | null; coverId: string | null; duplicate: boolean };
  try {
    storageKey = await deps.saveFile(bytes, check.ext);
    const key = storageKey;
    outcome = await deps.store.transaction(async (tx) => {
      const candidate = await tx.upsertCandidate({ email: fields.email, name: fields.name, phone: fields.phone });
      const existing = await tx.findApplication(fields.jobId, candidate.id);
      if (existing) return { applicationId: existing.id, resumeId: null, coverId: null, duplicate: true };
      const app = await tx.createApplication({ jobId: fields.jobId, candidateId: candidate.id, source: fields.source ?? "admin form" });
      await tx.createConsent({ applicationId: app.id, purpose: CONSENT_PURPOSE, noticeVersion: CONSENT_NOTICE_VERSION });
      const resume = await tx.createDocument({
        applicationId: app.id, kind: "resume", filename: input.file!.name.slice(0, 200), mime: check.mime, storageKey: key,
      });
      const cover = fields.note
        ? await tx.createDocument({
            applicationId: app.id, kind: "cover", filename: "cover-note.txt", mime: "text/plain", storageKey: "inline", text: fields.note,
          })
        : null;
      return { applicationId: app.id, resumeId: resume.id, coverId: cover?.id ?? null, duplicate: false };
    });
  } catch {
    if (storageKey) await deps.removeFile(storageKey).catch(() => {});
    return { ok: false, error: MSG.generic };
  }

  if (outcome.duplicate) {
    await deps.removeFile(storageKey).catch(() => {});
    return { ok: true, applicationId: outcome.applicationId, duplicate: true, text: "ok", message: MSG.duplicate };
  }

  // 7. Events never fail the application.
  const a = outcome.applicationId;
  await deps.emit("application.created", "Application", a, { jobId: fields.jobId }).catch(() => {});
  await deps.emit("consent.granted", "Application", a, { noticeVersion: CONSENT_NOTICE_VERSION }).catch(() => {});
  if (outcome.resumeId) await deps.emit("document.uploaded", "Document", outcome.resumeId, { applicationId: a }).catch(() => {});

  // 8. Text extraction after the transaction (FR-M9-08): its failure never fails the application.
  const text = outcome.resumeId ? await ingestText(deps, { id: outcome.resumeId, applicationId: a, bytes, ext: check.ext }) : "failed";
  if (outcome.coverId && fields.note) {
    await deps.store.saveText(outcome.coverId, a, fields.note, chunkText(fields.note)).catch(() => {});
  }
  return {
    ok: true, applicationId: a, duplicate: false, text,
    message: text === "failed" ? MSG.textFailed : text === "low" ? MSG.lowText : undefined,
  };
}
