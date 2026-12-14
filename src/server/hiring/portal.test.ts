// C-16: candidate portal rules. No database.
import { describe, expect, it, vi } from "vitest";

vi.mock("@/server/events", () => ({ emit: vi.fn(async () => ({})), EVENT_VERBS: [] }));
vi.mock("@/server/rights", () => ({ startAnonymisation: vi.fn(), exportApplicationData: vi.fn() }));

import { rejectionEmail, stageEmail } from "./mail";
import {
  anonymiseWithdrawnWith, checkPortalToken, graceCutoff, nextStep, PORTAL_FIELDS, plainStage, timeline, toPortalView, withdrawWith,
  WITHDRAW_GRACE_DAYS, WITHDRAW_MSG, WITHDRAWN_REASON, type WithdrawStore,
} from "./portal";
import { STAGES, type Stage } from "./stages";
import en from "@/messages/en.hiring.json";
import bn from "@/messages/bn.hiring.json";

const now = new Date("2026-12-11T06:00:00Z");
const day = 86_400_000;

describe("portal tokens", () => {
  const row = (over: Partial<{ kind: string; applicationId: string | null; expiresAt: Date }> = {}) => ({
    kind: "PORTAL", applicationId: "appA", expiresAt: new Date(now.getTime() + day), ...over,
  });
  it("open exactly the application they were made for", () => {
    expect(checkPortalToken(row(), now)).toEqual({ ok: true, applicationId: "appA" });
    expect(checkPortalToken(row({ applicationId: "appB" }), now)).toEqual({ ok: true, applicationId: "appB" });
  });
  it("refuse an expired token, other token kinds and missing rows", () => {
    expect(checkPortalToken(row({ expiresAt: now }), now)).toEqual({ ok: false, reason: "expired" });
    expect(checkPortalToken(row({ kind: "RESET" }), now)).toEqual({ ok: false, reason: "invalid" });
    expect(checkPortalToken(row({ applicationId: null }), now)).toEqual({ ok: false, reason: "invalid" });
    expect(checkPortalToken(null, now)).toEqual({ ok: false, reason: "invalid" });
  });
  it("stay usable for the whole 7 days (reusable, never marked used)", () => {
    const r = row({ expiresAt: new Date(now.getTime() + 7 * day) });
    expect(checkPortalToken(r, new Date(now.getTime() + 7 * day - 1)).ok).toBe(true);
    expect(checkPortalToken(r, new Date(now.getTime() + 7 * day - 1)).ok).toBe(true);
  });
});

describe("plain words and timeline", () => {
  it("map every stage to one of the five words", () => {
    expect(STAGES.map((s) => plainStage(s))).toEqual(["Received", "Being reviewed", "Interview", "Offer", "Closed", "Closed"]);
  });
  it("mark the steps up to the current one", () => {
    expect(timeline("INTERVIEW").map((t) => `${t.label}:${t.status}`)).toEqual(["Received:done", "Being reviewed:done", "Interview:current", "Offer:todo", "Closed:todo"]);
  });
  it("do not claim steps a closed application never reached", () => {
    expect(timeline("REJECTED").map((t) => `${t.label}:${t.status}`)).toEqual(["Received:done", "Closed:current"]);
    expect(timeline("HIRED").every((t) => t.status !== "todo")).toBe(true);
  });
  it("never explain a rejection", () => {
    expect(nextStep("REJECTED", false)).not.toMatch(/because|reason|score/i);
  });
});

describe("the portal view carries no evidence, scores, scorecards or notes", () => {
  const view = toPortalView({
    stage: "SCREEN", stageChangedAt: now, rejectionReason: null, jobTitle: "Support Lead", candidateName: "Nusrat Jahan", organisation: "Brightwave",
  });
  it("has only the listed fields", () => {
    expect(Object.keys(view).sort()).toEqual([...PORTAL_FIELDS].sort());
  });
  it("has no field or text that looks like a review", () => {
    const text = JSON.stringify(view).toLowerCase();
    for (const word of ["evidence", "score", "rating", "recommendation", "note", "sourced", "criteria", "quote", "%"]) expect(text).not.toContain(word);
  });
  it("shows a withdrawn application as withdrawn and hides the internal rejection reason", () => {
    const w = toPortalView({ stage: "REJECTED", stageChangedAt: now, rejectionReason: WITHDRAWN_REASON, jobTitle: "J", candidateName: "N", organisation: "O" });
    expect(w).toMatchObject({ withdrawn: true, canWithdraw: false, step: "Closed" });
    const r = toPortalView({ stage: "REJECTED", stageChangedAt: now, rejectionReason: "Weak on escalations", jobTitle: "J", candidateName: "N", organisation: "O" });
    expect(JSON.stringify(r)).not.toContain("Weak on escalations");
  });
});

describe("withdraw", () => {
  function store(stage: Stage) {
    const row = { stage, reason: null as string | null, consentWithdrawnAt: null as Date | null };
    const s: WithdrawStore = {
      application: async () => ({ id: "appA", stage: row.stage }),
      withdraw: async (_id, from, at) => {
        if (row.stage !== from) return false;
        Object.assign(row, { stage: "REJECTED", reason: WITHDRAWN_REASON, consentWithdrawnAt: at });
        return true;
      },
    };
    return { row, s };
  }
  it("rejects with the withdrawn reason, withdraws consent and emits both events", async () => {
    const { row, s } = store("INTERVIEW");
    const emit = vi.fn(async () => null);
    expect(await withdrawWith({ store: s, emit, now: () => now }, "appA")).toEqual({ ok: true });
    expect(row).toEqual({ stage: "REJECTED", reason: WITHDRAWN_REASON, consentWithdrawnAt: now });
    expect(emit.mock.calls.map((c) => (c as unknown[])[1])).toEqual(["application.stage_changed", "consent.withdrawn"]);
  });
  it("refuses a closed application", async () => {
    for (const st of ["REJECTED", "HIRED"] as Stage[]) {
      expect(await withdrawWith({ store: store(st).s, emit: async () => null }, "appA")).toEqual({ ok: false, error: WITHDRAW_MSG.closed });
    }
  });
  it("starts anonymisation only after the grace period, and one failure does not stop the rest", async () => {
    const withdrawnAt = new Map([["early", new Date(now.getTime() - (WITHDRAW_GRACE_DAYS + 1) * day)], ["late", new Date(now.getTime() - day)], ["broken", new Date(now.getTime() - 30 * day)]]);
    const anonymise = vi.fn(async (id: string) => {
      if (id === "broken") throw new Error("not implemented");
    });
    const due = async (cutoff: Date) => [...withdrawnAt].filter(([, at]) => at <= cutoff).map(([id]) => id);
    expect(graceCutoff(now).getTime()).toBe(now.getTime() - WITHDRAW_GRACE_DAYS * day);
    expect(await anonymiseWithdrawnWith({ due, anonymise }, now)).toEqual({ anonymised: ["early"], failed: ["broken"] });
    expect(anonymise).not.toHaveBeenCalledWith("late");
  });
});

describe("candidate emails", () => {
  const c = { candidateName: "Nusrat Jahan", jobTitle: "Support Lead", organisation: "Brightwave", link: "https://hr.example.com/portal/abc" };
  it("go out for every stage but a rejection, each with the portal link", () => {
    for (const s of ["APPLIED", "SCREEN", "INTERVIEW", "OFFER", "HIRED"] as Stage[]) {
      const m = stageEmail(s, c)!;
      expect(m.text).toContain(c.link);
      expect(m.subject).toContain(plainStage(s));
    }
    expect(stageEmail("REJECTED", c)).toBeNull();
  });
  it("use a courteous template for rejections with the short reason", () => {
    const m = rejectionEmail(c, "We chose a candidate with more team-lead experience.");
    expect(m.text).toContain("Thank you for your interest");
    expect(m.text).toContain("In short: We chose a candidate with more team-lead experience.");
    expect(m.text).toContain(c.link);
    expect(rejectionEmail(c, "x".repeat(900)).text).not.toContain("x".repeat(301));
    expect(rejectionEmail(c, "  ").text).not.toContain("In short");
  });
});

describe("portal text in English and Bangla (C-17)", () => {
  it("has every step word and next-step message in both languages", () => {
    const keys = [
      ...["Received", "Being reviewed", "Interview", "Offer", "Closed"].map((s) => `portal.step.${s}`),
      ...[...STAGES, "WITHDRAWN"].map((s) => `portal.next.${s}`),
    ];
    for (const k of keys) {
      expect((en as Record<string, string>)[k], k).toBeTruthy();
      expect((bn as Record<string, string>)[k], k).toBeTruthy();
    }
    // The English catalogue says the same as the code's own wording.
    for (const s of STAGES) expect((en as Record<string, string>)[`portal.next.${s}`]).toBe(nextStep(s, false));
    expect((en as Record<string, string>)["portal.next.WITHDRAWN"]).toBe(nextStep("APPLIED", true));
  });
});

vi.mock("server-only", () => ({}));
