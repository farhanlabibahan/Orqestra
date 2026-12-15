// C-15: offer states, approvals and amount visibility. No database.
import { describe, expect, it, vi } from "vitest";

vi.mock("@/server/events", () => ({ emit: vi.fn(async () => ({})), EVENT_VERBS: [] }));

import {
  canReadAmount, createOfferWith, decideApprovalWith, employeePrefillUrl, formatAmount, markWith, OFFER_MSG, offerSteps, outcome,
  parseAmount, pickApprovers, submitOfferWith, updateOfferWith, type ApprovalRow, type OfferRow, type OfferState, type OfferStore,
} from "./offers";

function world(stage = "OFFER") {
  const app = { id: "a1", stage, candidate: { name: "Nusrat Jahan", email: "nusrat@example.com" }, jobTitle: "Support Lead" };
  let offer: (OfferRow & { approvals: ApprovalRow[] }) | null = null;
  const people = [
    { id: "rec1", role: "ADMIN" as const },
    { id: "adm1", role: "ADMIN" as const },
    { id: "adm2", role: "ADMIN" as const },
    { id: "own1", role: "SUPER_ADMIN" as const },
  ];
  const store: OfferStore = {
    application: async (id) => (id === app.id ? app : null),
    offerByApplication: async () => offer,
    offer: async (id) => (offer && offer.id === id ? { ...offer, approvals: offer.approvals.map((a) => ({ ...a })) } : null),
    create: async (i) => {
      if (offer) return null;
      offer = { id: "o1", applicationId: i.applicationId, state: "DRAFT", createdById: i.createdById, currency: i.currency, amount: i.amount, approvals: [] };
      return { id: "o1" };
    },
    update: async (_id, d) => {
      if (!offer || offer.state !== "DRAFT") return false;
      Object.assign(offer, d);
      return true;
    },
    transition: async (_id, from, to, extra, payload) => {
      if (!offer || offer.state !== from) return false;
      offer.state = to;
      if (extra === "submit") {
        const { approvers } = payload as { approvers: string[] };
        offer.approvals = approvers.map((approverId, i) => ({ id: `ap${i + 1}`, approverId, state: "PENDING", note: null }));
      }
      if (extra === "accept" && app.stage === "OFFER") app.stage = "HIRED";
      return true;
    },
    eligibleApprovers: async () => people.filter((p) => p.role === "ADMIN" || p.role === "SUPER_ADMIN"),
    decide: async (_offerId, id, state, note) => {
      const a = offer?.approvals.find((x) => x.id === id && x.state === "PENDING");
      if (!a) return false;
      Object.assign(a, { state, note });
      const next = outcome(offer!.approvals);
      if (next) offer!.state = next;
      if (next === "DRAFT") offer!.approvals.forEach((approval) => { if (approval.state === "PENDING") approval.state = "CANCELLED"; });
      return { next };
    },
  };
  return { app, get offer() { return offer; }, deps: { store, emit: vi.fn(async () => null) } };
}
const rec = { id: "rec1", role: "ADMIN" as const };
const adm1 = { id: "adm1", role: "ADMIN" as const };
const adm2 = { id: "adm2", role: "ADMIN" as const };

async function submitted(w = world()) {
  await createOfferWith(w.deps, rec, "a1", { currency: "BDT", amount: "85,000" });
  await submitOfferWith(w.deps, rec, "o1");
  return w;
}

describe("amounts", () => {
  it("parses money without float drift", () => {
    expect(parseAmount("85,000")).toBe("85000.00");
    expect(parseAmount("৳ 1,20,000.5")).toBe("120000.50");
    expect(parseAmount(0)).toBeNull();
    expect(parseAmount("-5")).toBeNull();
    expect(parseAmount("12.345")).toBeNull();
    expect(parseAmount("abc")).toBeNull();
  });
  it("shows taka with ৳ and Bangladeshi grouping", () => {
    expect(formatAmount("120000.00", "BDT")).toBe("৳1,20,000");
    expect(formatAmount("85000.50", "BDT")).toBe("৳85,000.50");
    expect(formatAmount("1200", "USD")).toBe("$1,200");
  });
  it("lets only Recruiter, Admin and Owner read the amount", () => {
    expect(["ADMIN", "ADMIN", "SUPER_ADMIN"].every((r) => canReadAmount(r as never))).toBe(true);
    expect(canReadAmount("EMPLOYEE")).toBe(false);
    expect(canReadAmount("EMPLOYEE")).toBe(false);
  });
});

describe("approvers", () => {
  it("are the Admins other than the creator, with Owners only as a fallback", () => {
    const people = [{ id: "adm1", role: "ADMIN" as const }, { id: "own1", role: "SUPER_ADMIN" as const }];
    expect(pickApprovers(people, "rec1")).toEqual(["adm1"]);
    expect(pickApprovers(people, "adm1")).toEqual(["own1"]);
    expect(pickApprovers([{ id: "adm1", role: "ADMIN" }], "adm1")).toEqual([]);
  });
  it("decide the outcome only when every live approval is in", () => {
    expect(outcome([{ state: "APPROVED" }, { state: "PENDING" }])).toBeNull();
    expect(outcome([{ state: "APPROVED" }, { state: "APPROVED" }, { state: "CANCELLED" }])).toBe("APPROVED");
    expect(outcome([{ state: "APPROVED" }, { state: "REJECTED" }])).toBe("DRAFT");
    expect(outcome([])).toBeNull();
  });
});

describe("offer flow", () => {
  it("creates a DRAFT only in the Offer stage, once", async () => {
    expect(await createOfferWith(world("INTERVIEW").deps, rec, "a1", { currency: "BDT", amount: "1000" })).toEqual({ ok: false, error: OFFER_MSG.stage });
    const w = world();
    expect(await createOfferWith(w.deps, rec, "a1", { currency: "BDT", amount: "x" })).toEqual({ ok: false, error: OFFER_MSG.amount });
    expect(await createOfferWith(w.deps, rec, "a1", { currency: "EUR", amount: "1000" })).toEqual({ ok: false, error: OFFER_MSG.currency });
    expect(await createOfferWith(w.deps, rec, "a1", { currency: "BDT", amount: "85000" })).toEqual({ ok: true, id: "o1" });
    expect(w.offer).toMatchObject({ state: "DRAFT", createdById: "rec1", amount: "85000.00" });
    expect(await createOfferWith(w.deps, rec, "a1", { currency: "BDT", amount: "90000" })).toEqual({ ok: false, error: OFFER_MSG.exists });
  });

  it("submits for approval to every Admin other than the creator", async () => {
    const w = await submitted();
    expect(w.offer!.state).toBe("PENDING_APPROVAL");
    expect(w.offer!.approvals.map((a) => a.approverId)).toEqual(["adm1", "adm2"]);
    expect(await updateOfferWith(w.deps, rec, "o1", { currency: "BDT", amount: "1" })).toEqual({ ok: false, error: OFFER_MSG.notDraft });
  });

  it("never lets the creator approve their own offer", async () => {
    const w = world();
    await createOfferWith(w.deps, adm1, "a1", { currency: "BDT", amount: "85000" });
    await submitOfferWith(w.deps, adm1, "o1");
    expect(w.offer!.approvals.map((a) => a.approverId)).toEqual(["rec1", "adm2"]);
    expect(await decideApprovalWith(w.deps, adm1, "o1", "APPROVED")).toEqual({ ok: false, error: OFFER_MSG.self });
  });

  it("refuses to submit when nobody but the creator could approve", async () => {
    const w = world();
    w.deps.store.eligibleApprovers = async () => [{ id: "adm1", role: "ADMIN" }];
    await createOfferWith(w.deps, adm1, "a1", { currency: "BDT", amount: "85000" });
    expect(await submitOfferWith(w.deps, adm1, "o1")).toEqual({ ok: false, error: OFFER_MSG.noApprovers });
    expect(w.offer!.state).toBe("DRAFT");
  });

  it("becomes APPROVED only when every approver approves", async () => {
    const w = await submitted();
    await decideApprovalWith(w.deps, adm1, "o1", "APPROVED");
    expect(w.offer!.state).toBe("PENDING_APPROVAL");
    expect(await decideApprovalWith(w.deps, adm1, "o1", "APPROVED")).toEqual({ ok: false, error: OFFER_MSG.notApprover });
    await decideApprovalWith(w.deps, adm2, "o1", "APPROVED");
    expect(w.offer!.state).toBe("APPROVED");
  });

  it("goes back to DRAFT with the note on any rejection, and can be resubmitted", async () => {
    const w = await submitted();
    expect(await decideApprovalWith(w.deps, adm1, "o1", "REJECTED", " ")).toEqual({ ok: false, error: OFFER_MSG.note });
    expect((await decideApprovalWith(w.deps, adm1, "o1", "REJECTED", "Above the band for this role")).ok).toBe(true);
    expect(w.offer!.state).toBe("DRAFT");
    expect(w.offer!.approvals.find((a) => a.approverId === "adm1")).toMatchObject({ state: "REJECTED", note: "Above the band for this role" });
    expect(w.offer!.approvals.find((a) => a.approverId === "adm2")!.state).toBe("CANCELLED");
    expect(await decideApprovalWith(w.deps, adm2, "o1", "APPROVED")).toEqual({ ok: false, error: OFFER_MSG.state });
    expect((await updateOfferWith(w.deps, rec, "o1", { currency: "BDT", amount: "80000" })).ok).toBe(true);
    expect((await submitOfferWith(w.deps, rec, "o1")).ok).toBe(true);
    expect(w.offer!.approvals.every((a) => a.state === "PENDING")).toBe(true);
  });

  it("is sent, then accepted (hiring the candidate and prefilling the employee form) or declined", async () => {
    const w = await submitted();
    expect(await markWith(w.deps, rec, "o1", "SENT")).toEqual({ ok: false, error: OFFER_MSG.state });
    await decideApprovalWith(w.deps, adm1, "o1", "APPROVED");
    await decideApprovalWith(w.deps, adm2, "o1", "APPROVED");
    expect(await markWith(w.deps, rec, "o1", "ACCEPTED")).toEqual({ ok: false, error: OFFER_MSG.state });
    expect((await markWith(w.deps, rec, "o1", "SENT")).ok).toBe(true);
    const r = await markWith(w.deps, rec, "o1", "ACCEPTED");
    expect(w.offer!.state).toBe("ACCEPTED");
    expect(w.app.stage).toBe("HIRED");
    expect(r).toEqual({ ok: true, id: "o1", prefillUrl: employeePrefillUrl({ name: "Nusrat Jahan", email: "nusrat@example.com", title: "Support Lead" }) });
    expect(JSON.parse(decodeURIComponent(r.ok ? r.prefillUrl!.split("prefill=")[1] : ""))).toEqual({ name: "Nusrat Jahan", email: "nusrat@example.com", title: "Support Lead" });
    expect(await markWith(w.deps, rec, "o1", "DECLINED")).toEqual({ ok: false, error: OFFER_MSG.state });
  });

  it("can be declined after sending, leaving the stage alone", async () => {
    const w = await submitted();
    await decideApprovalWith(w.deps, adm1, "o1", "APPROVED");
    await decideApprovalWith(w.deps, adm2, "o1", "APPROVED");
    await markWith(w.deps, rec, "o1", "SENT");
    expect((await markWith(w.deps, rec, "o1", "DECLINED")).ok).toBe(true);
    expect(w.offer!.state).toBe("DECLINED");
    expect(w.app.stage).toBe("OFFER");
  });
});

describe("step indicator", () => {
  it("marks done, current and to-do steps", () => {
    const s = (st: OfferState) => offerSteps(st).map((x) => `${x.label}:${x.status}`);
    expect(s("DRAFT")).toEqual(["Draft:current", "Approval:todo", "Approved:todo", "Sent:todo", "Accepted:todo"]);
    expect(s("SENT")).toEqual(["Draft:done", "Approval:done", "Approved:done", "Sent:current", "Accepted:todo"]);
    expect(s("DECLINED")).toEqual(["Draft:done", "Approval:done", "Approved:done", "Sent:done", "Declined:done"]);
  });
});
