// Offers (M15, FR-M15-01 to -05). Owner: Person C.
// DRAFT -> PENDING_APPROVAL -> APPROVED -> SENT -> ACCEPTED or DECLINED. A rejection returns the offer to DRAFT
// with the approver's note. The creator never approves their own offer. Sending and the reply are recorded by hand:
// no offer letter is generated (FR-M15-05). Only Recruiter, Admin and Owner can read the amount.
import { z } from "zod";
import { db } from "@/server/db";
import { requireRole, type SessionUser } from "@/server/guard";
import type { RoleName } from "@/lib/roles";
import { emitHiring } from "./pipeline";

export const CURRENCIES = ["BDT", "USD"] as const;
export type Currency = (typeof CURRENCIES)[number];
export const MAX_AMOUNT = 9_999_999_999.99;
export const MAX_NOTE = 1000;
export const AMOUNT_ROLES: RoleName[] = ["RECRUITER", "ADMIN", "OWNER"];
export const OFFER_STATES = ["DRAFT", "PENDING_APPROVAL", "APPROVED", "SENT", "ACCEPTED", "DECLINED"] as const;
export type OfferState = (typeof OFFER_STATES)[number];
export type ApprovalState = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

export const OFFER_MSG = {
  amount: "Enter the amount as a positive number with at most two decimals.",
  currency: "Choose taka (BDT) or US dollars (USD).",
  notFound: "This offer could not be found.",
  appNotFound: "This application could not be found.",
  stage: "Move the application to the Offer stage before making an offer.",
  exists: "This application already has an offer.",
  notDraft: "Only a draft offer can be changed or sent for approval.",
  noApprovers: "There is no Admin other than the creator to approve this offer. Add another Admin first.",
  notApprover: "You are not an approver on this offer, or you have already decided.",
  self: "You created this offer, so you cannot approve it.",
  note: "Say why you are rejecting the offer.",
  noteLong: `Keep the note under ${MAX_NOTE} characters.`,
  state: "The offer is not in the right state for this step. Reload the page.",
} as const;

// ---- pure rules ----

/** "85000", "85,000.50" -> "85000.50"-style string; null when invalid. Kept as a string to avoid float rounding. */
export function parseAmount(raw: unknown): string | null {
  if (typeof raw !== "string" && typeof raw !== "number") return null;
  const s = String(raw).replace(/[,\s৳$]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  if (!(n > 0) || n > MAX_AMOUNT) return null;
  return n.toFixed(2);
}

/** "৳85,000" for BDT (Bangladeshi grouping), "$1,200.50" for USD. */
export function formatAmount(amount: string | number, currency: string): string {
  const n = Number(amount);
  const frac = Number.isInteger(n) ? 0 : 2;
  if (currency === "BDT") return `৳${n.toLocaleString("en-IN", { minimumFractionDigits: frac, maximumFractionDigits: 2 })}`;
  return `${currency === "USD" ? "$" : `${currency} `}${n.toLocaleString("en-US", { minimumFractionDigits: frac, maximumFractionDigits: 2 })}`;
}

export function canReadAmount(role: RoleName): boolean {
  return AMOUNT_ROLES.includes(role);
}

/** Approvers: active Admins other than the creator; Owners only when there is no such Admin. */
export function pickApprovers(people: { id: string; role: RoleName }[], creatorId: string): string[] {
  const admins = people.filter((p) => p.role === "ADMIN" && p.id !== creatorId).map((p) => p.id);
  if (admins.length) return admins;
  return people.filter((p) => p.role === "OWNER" && p.id !== creatorId).map((p) => p.id);
}

/** The offer state once every live approval is decided, or null while some are still pending. */
export function outcome(approvals: { state: string }[]): "APPROVED" | "DRAFT" | null {
  const live = approvals.filter((a) => a.state !== "CANCELLED");
  if (live.some((a) => a.state === "REJECTED")) return "DRAFT";
  if (live.length > 0 && live.every((a) => a.state === "APPROVED")) return "APPROVED";
  return null;
}

/** The step indicator (design 8). DECLINED replaces ACCEPTED as the last step. */
export function offerSteps(state: OfferState): { key: string; label: string; status: "done" | "current" | "todo" }[] {
  const last = state === "DECLINED" ? { key: "DECLINED", label: "Declined" } : { key: "ACCEPTED", label: "Accepted" };
  const steps = [
    { key: "DRAFT", label: "Draft" },
    { key: "PENDING_APPROVAL", label: "Approval" },
    { key: "APPROVED", label: "Approved" },
    { key: "SENT", label: "Sent" },
    last,
  ];
  const at = steps.findIndex((s) => s.key === state);
  return steps.map((s, i) => ({ ...s, status: i < at ? "done" : i === at ? (i === steps.length - 1 ? "done" : "current") : "todo" }));
}

// ---- store ----

export type OfferRow = { id: string; applicationId: string; state: OfferState; createdById: string | null; currency: string; amount: string | null };
export type ApprovalRow = { id: string; approverId: string; state: ApprovalState; note: string | null };

export type OfferStore = {
  application(id: string): Promise<{ id: string; stage: string; candidate: { name: string; email: string }; jobTitle: string } | null>;
  offerByApplication(applicationId: string): Promise<OfferRow | null>;
  offer(id: string): Promise<(OfferRow & { approvals: ApprovalRow[] }) | null>;
  create(i: { applicationId: string; createdById: string; currency: Currency; amount: string }): Promise<{ id: string } | null>;
  update(id: string, data: { currency: Currency; amount: string }): Promise<boolean>;
  /** Changes the state only if it is still `from`; extra work runs in the same transaction. */
  transition(id: string, from: OfferState, to: OfferState, extra?: "submit" | "approve" | "reject" | "accept", payload?: unknown): Promise<boolean>;
  eligibleApprovers(): Promise<{ id: string; role: RoleName }[]>;
  decide(approvalId: string, state: "APPROVED" | "REJECTED", note: string | null): Promise<boolean>;
};

type Deps = { store: OfferStore; emit: typeof emitHiring };
export type OfferResult = { ok: true; id: string; prefillUrl?: string } | { ok: false; error: string };
type Actor = Pick<SessionUser, "id" | "role">;

const offerInput = z.object({ currency: z.enum(CURRENCIES, { error: OFFER_MSG.currency }), amount: z.unknown() });

export async function createOfferWith(deps: Deps, actor: Actor, applicationId: string, input: { currency: string; amount: unknown }): Promise<OfferResult> {
  const p = offerInput.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? OFFER_MSG.currency };
  const amount = parseAmount(p.data.amount);
  if (!amount) return { ok: false, error: OFFER_MSG.amount };
  const app = await deps.store.application(applicationId);
  if (!app) return { ok: false, error: OFFER_MSG.appNotFound };
  if (app.stage !== "OFFER") return { ok: false, error: OFFER_MSG.stage };
  if (await deps.store.offerByApplication(applicationId)) return { ok: false, error: OFFER_MSG.exists };
  const row = await deps.store.create({ applicationId, createdById: actor.id, currency: p.data.currency, amount });
  if (!row) return { ok: false, error: OFFER_MSG.exists };
  await deps.emit(actor.id, "offer.created", "Offer", row.id, { applicationId });
  return { ok: true, id: row.id };
}

export async function updateOfferWith(deps: Deps, actor: Actor, offerId: string, input: { currency: string; amount: unknown }): Promise<OfferResult> {
  const p = offerInput.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? OFFER_MSG.currency };
  const amount = parseAmount(p.data.amount);
  if (!amount) return { ok: false, error: OFFER_MSG.amount };
  const offer = await deps.store.offer(offerId);
  if (!offer) return { ok: false, error: OFFER_MSG.notFound };
  if (offer.state !== "DRAFT") return { ok: false, error: OFFER_MSG.notDraft };
  if (!(await deps.store.update(offerId, { currency: p.data.currency, amount }))) return { ok: false, error: OFFER_MSG.notDraft };
  await deps.emit(actor.id, "offer.updated", "Offer", offerId);
  return { ok: true, id: offerId };
}

export async function submitOfferWith(deps: Deps, actor: Actor, offerId: string): Promise<OfferResult> {
  const offer = await deps.store.offer(offerId);
  if (!offer) return { ok: false, error: OFFER_MSG.notFound };
  if (offer.state !== "DRAFT") return { ok: false, error: OFFER_MSG.notDraft };
  // An offer made before the creator was recorded counts the submitter as the creator.
  const creator = offer.createdById ?? actor.id;
  const approvers = pickApprovers(await deps.store.eligibleApprovers(), creator);
  if (approvers.length === 0) return { ok: false, error: OFFER_MSG.noApprovers };
  if (!(await deps.store.transition(offerId, "DRAFT", "PENDING_APPROVAL", "submit", { approvers, creator }))) return { ok: false, error: OFFER_MSG.state };
  await deps.emit(actor.id, "offer.submitted", "Offer", offerId, { approvers: approvers.length });
  return { ok: true, id: offerId };
}

export async function decideApprovalWith(deps: Deps, actor: Actor, offerId: string, decision: "APPROVED" | "REJECTED", note?: string | null): Promise<OfferResult> {
  const offer = await deps.store.offer(offerId);
  if (!offer) return { ok: false, error: OFFER_MSG.notFound };
  if (offer.createdById === actor.id) return { ok: false, error: OFFER_MSG.self };
  if (offer.state !== "PENDING_APPROVAL") return { ok: false, error: OFFER_MSG.state };
  const mine = offer.approvals.find((a) => a.approverId === actor.id && a.state === "PENDING");
  if (!mine) return { ok: false, error: OFFER_MSG.notApprover };
  const text = (note ?? "").trim();
  if (decision === "REJECTED" && text.length < 3) return { ok: false, error: OFFER_MSG.note };
  if (text.length > MAX_NOTE) return { ok: false, error: OFFER_MSG.noteLong };
  if (!(await deps.store.decide(mine.id, decision, text || null))) return { ok: false, error: OFFER_MSG.notApprover };

  const after = offer.approvals.map((a) => (a.id === mine.id ? { ...a, state: decision } : a));
  const next = outcome(after);
  if (next === "DRAFT") await deps.store.transition(offerId, "PENDING_APPROVAL", "DRAFT", "reject");
  if (next === "APPROVED") await deps.store.transition(offerId, "PENDING_APPROVAL", "APPROVED", "approve");
  await deps.emit(actor.id, "offer.approval.decided", "Offer", offerId, { decision, ...(next ? { offerState: next } : {}) });
  return { ok: true, id: offerId };
}

export async function markWith(deps: Deps, actor: Actor, offerId: string, to: "SENT" | "ACCEPTED" | "DECLINED"): Promise<OfferResult> {
  const offer = await deps.store.offer(offerId);
  if (!offer) return { ok: false, error: OFFER_MSG.notFound };
  const from: OfferState = to === "SENT" ? "APPROVED" : "SENT";
  if (offer.state !== from) return { ok: false, error: OFFER_MSG.state };
  if (!(await deps.store.transition(offerId, from, to, to === "ACCEPTED" ? "accept" : undefined))) return { ok: false, error: OFFER_MSG.state };
  await deps.emit(actor.id, `offer.${to.toLowerCase()}`, "Offer", offerId);
  if (to !== "ACCEPTED") return { ok: true, id: offerId };
  await deps.emit(actor.id, "application.stage_changed", "Application", offer.applicationId, { from: "OFFER", to: "HIRED", via: "offer accepted" });
  const app = await deps.store.application(offer.applicationId);
  return { ok: true, id: offerId, prefillUrl: app ? employeePrefillUrl({ name: app.candidate.name, email: app.candidate.email, title: app.jobTitle }) : undefined };
}

/** A's new-employee form, prefilled with what the hire already gave us. */
export function employeePrefillUrl(p: { name: string; email: string; title: string }): string {
  return `/employees/new?prefill=${encodeURIComponent(JSON.stringify(p))}`;
}

// ---- database ----

const toRow = (o: { id: string; applicationId: string; state: string; createdById: string | null; currency: string; amount: { toString(): string } | null }): OfferRow => ({
  id: o.id, applicationId: o.applicationId, state: o.state as OfferState, createdById: o.createdById, currency: o.currency, amount: o.amount ? o.amount.toString() : null,
});

export const prismaOfferStore: OfferStore = {
  application: async (id) => {
    const a = await db.application.findUnique({ where: { id }, select: { id: true, stage: true, candidate: { select: { name: true, email: true } }, job: { select: { title: true } } } });
    return a ? { id: a.id, stage: a.stage, candidate: a.candidate, jobTitle: a.job.title } : null;
  },
  offerByApplication: async (applicationId) => {
    const o = await db.offer.findUnique({ where: { applicationId } });
    return o ? toRow(o) : null;
  },
  offer: async (id) => {
    const o = await db.offer.findUnique({ where: { id }, include: { approvals: true } });
    return o ? { ...toRow(o), approvals: o.approvals.map((a) => ({ id: a.id, approverId: a.approverId, state: a.state as ApprovalState, note: a.note })) } : null;
  },
  create: async (i) => {
    try {
      return await db.offer.create({ data: i, select: { id: true } });
    } catch {
      return null; // unique on applicationId
    }
  },
  update: async (id, data) => (await db.offer.updateMany({ where: { id, state: "DRAFT" }, data })).count === 1,
  transition: (id, from, to, extra, payload) =>
    db.$transaction(async (tx) => {
      const now = new Date();
      const r = await tx.offer.updateMany({
        where: { id, state: from },
        data: { state: to, ...(to === "APPROVED" || to === "ACCEPTED" || to === "DECLINED" ? { decidedAt: now } : {}) },
      });
      if (r.count !== 1) return false;
      if (extra === "submit") {
        const { approvers, creator } = payload as { approvers: string[]; creator: string };
        await tx.offerApproval.deleteMany({ where: { offerId: id } });
        await tx.offerApproval.createMany({ data: approvers.map((approverId) => ({ offerId: id, approverId })) });
        await tx.offer.updateMany({ where: { id, createdById: null }, data: { createdById: creator } });
      }
      if (extra === "reject") await tx.offerApproval.updateMany({ where: { offerId: id, state: "PENDING" }, data: { state: "CANCELLED", decidedAt: now } });
      if (extra === "accept") {
        const o = await tx.offer.findUnique({ where: { id }, select: { applicationId: true } });
        if (o) await tx.application.updateMany({ where: { id: o.applicationId, stage: "OFFER" }, data: { stage: "HIRED", stageChangedAt: now, rejectionReason: null } });
      }
      return true;
    }),
  eligibleApprovers: async () =>
    (await db.user.findMany({ where: { active: true, role: { in: ["ADMIN", "OWNER"] } }, select: { id: true, role: true } })) as { id: string; role: RoleName }[],
  decide: async (approvalId, state, note) =>
    (await db.offerApproval.updateMany({ where: { id: approvalId, state: "PENDING" }, data: { state, note, decidedAt: new Date() } })).count === 1,
};

const deps: Deps = { store: prismaOfferStore, emit: emitHiring };
const TEAM = ["RECRUITER", "ADMIN", "OWNER"] as const;

export async function createOffer(applicationId: string, input: { currency: string; amount: unknown }) {
  return createOfferWith(deps, await requireRole(...TEAM), applicationId, input);
}
export async function updateOffer(offerId: string, input: { currency: string; amount: unknown }) {
  return updateOfferWith(deps, await requireRole(...TEAM), offerId, input);
}
export async function submitOffer(offerId: string) {
  return submitOfferWith(deps, await requireRole(...TEAM), offerId);
}
export async function decideApproval(offerId: string, decision: "APPROVED" | "REJECTED", note?: string | null) {
  return decideApprovalWith(deps, await requireRole("ADMIN", "OWNER"), offerId, decision, note);
}
export async function markSent(offerId: string) {
  return markWith(deps, await requireRole(...TEAM), offerId, "SENT");
}
export async function markAccepted(offerId: string) {
  return markWith(deps, await requireRole(...TEAM), offerId, "ACCEPTED");
}
export async function markDeclined(offerId: string) {
  return markWith(deps, await requireRole(...TEAM), offerId, "DECLINED");
}

/** What the application page shows. The amount is null and `hidden` is true for roles that may not read it. */
export async function getOffer(applicationId: string) {
  const viewer = await requireRole("RECRUITER", "ADMIN", "OWNER", "MANAGER");
  const o = await db.offer.findUnique({ where: { applicationId }, include: { approvals: true } });
  if (!o) return null;
  const ids = [...new Set([...o.approvals.map((a) => a.approverId), ...(o.createdById ? [o.createdById] : [])])];
  const names = ids.length ? Object.fromEntries((await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })).map((u) => [u.id, u.name])) : {};
  const readable = canReadAmount(viewer.role);
  const approvals = o.approvals
    .filter((a) => a.state !== "CANCELLED")
    .map((a) => ({ id: a.id, approverId: a.approverId, name: (names[a.approverId] as string | undefined) ?? "Former user", state: a.state as ApprovalState, note: a.note, decidedAt: a.decidedAt }));
  const lastRejection = o.state === "DRAFT" ? approvals.filter((a) => a.state === "REJECTED").sort((a, b) => (b.decidedAt?.getTime() ?? 0) - (a.decidedAt?.getTime() ?? 0))[0] ?? null : null;
  return {
    id: o.id,
    state: o.state as OfferState,
    currency: o.currency,
    amount: readable && o.amount ? o.amount.toString() : null,
    amountText: readable && o.amount ? formatAmount(o.amount.toString(), o.currency) : "Hidden",
    hidden: !readable,
    createdBy: o.createdById ? ((names[o.createdById] as string | undefined) ?? "Former user") : null,
    approvals,
    lastRejection,
    canEdit: readable && o.state === "DRAFT",
    canManage: readable,
    canDecide: o.state === "PENDING_APPROVAL" && o.createdById !== viewer.id && approvals.some((a) => a.approverId === viewer.id && a.state === "PENDING"),
  };
}
