import { describe, expect, it } from "vitest";
import { DEFAULT_POLICY } from "@/lib/hr-policy";
import { buildTemplate, canAcceptHandover, canCompleteTask, canSeeCase, checkClose, handoverWarning, visibleTasks, type CaseRecord, type TaskRecord, type Viewer } from "@/lib/exit-rules";

const task = (o: Partial<TaskRecord> & { id: string }): TaskRecord => ({ caseId: "c1", kind: "HANDOVER", title: "t", ownerId: "leaver", successorId: null, successorAcceptedAt: null, state: "OPEN", dueOn: null, ...o });
const mkCase = (tasks: TaskRecord[], o: Partial<CaseRecord> = {}): CaseRecord => ({ id: "c1", employeeId: "leaver", lastWorkingDay: "2026-12-17", reasonCode: "resignation", state: "OPEN", tasks, ...o });
const viewer = (role: Viewer["role"], employeeId: string | null, reports: string[] = []): Viewer => ({ role, employeeId, reportIds: new Set(reports) });

describe("buildTemplate", () => {
  it("makes one HANDOVER per responsibility plus ACCESS, ASSET and KNOWLEDGE", () => {
    const t = buildTemplate({ responsibilities: ["Client portal", " ", "Payroll run"], lastWorkingDay: "2026-12-17", leaverId: "leaver", accessOwnerId: "admin" });
    expect(t.map((x) => x.kind)).toEqual(["HANDOVER", "HANDOVER", "ACCESS", "ASSET", "KNOWLEDGE"]);
    expect(t.every((x) => x.dueOn === "2026-12-17")).toBe(true);
    expect(t.find((x) => x.kind === "ACCESS")!.ownerId).toBe("admin");
    expect(t.find((x) => x.kind === "ASSET")!.ownerId).toBe("leaver");
  });
  it("has no handover when no responsibility is entered", () => {
    expect(buildTemplate({ responsibilities: [], lastWorkingDay: "2026-12-17", leaverId: "l", accessOwnerId: null }).map((x) => x.kind)).toEqual(["ACCESS", "ASSET", "KNOWLEDGE"]);
  });
});

describe("handoverWarning (weekend Fri+Sat, last day Thu 2026-12-17)", () => {
  const c = mkCase([task({ id: "h" })]);
  const w = (today: string, cc = c, hol = new Set<string>()) => handoverWarning(cc, today, DEFAULT_POLICY, hol);
  it("is off with 6 working days left and on with 5", () => {
    expect(w("2026-12-09").warn).toBe(false); // Thu 10, Sun 13..Thu 17 = 6
    expect(w("2026-12-09").workingDaysLeft).toBe(6);
    expect(w("2026-12-10").warn).toBe(true); // Sun 13..Thu 17 = 5 (Fri and Sat skipped)
    expect(w("2026-12-10").workingDaysLeft).toBe(5);
  });
  it("a holiday inside the window moves the boundary a day earlier", () => {
    expect(w("2026-12-09", c, new Set(["2026-12-14"])).warn).toBe(true);
  });
  it("disappears once the successor has accepted", () => {
    expect(w("2026-12-12", mkCase([task({ id: "h", successorId: "s", successorAcceptedAt: new Date() })])).warn).toBe(false);
  });
  it("ignores done handovers, other kinds and closed cases", () => {
    expect(w("2026-12-12", mkCase([task({ id: "h", state: "DONE" })])).warn).toBe(false);
    expect(w("2026-12-12", mkCase([task({ id: "a", kind: "ACCESS" })])).warn).toBe(false);
    expect(w("2026-12-12", mkCase([task({ id: "h" })], { state: "DONE" })).warn).toBe(false);
  });
  it("stays on after the last day while a handover is unaccepted", () => {
    expect(w("2026-12-20").warn).toBe(true);
  });
});

describe("checkClose", () => {
  it("allows closing when every task is done", () => {
    expect(checkClose(mkCase([task({ id: "a", state: "DONE" })]))).toEqual({ ok: true, overridden: false });
  });
  it("refuses while an ACCESS task is open, even with a reason", () => {
    expect(checkClose(mkCase([task({ id: "a", kind: "ACCESS" })]), "because").ok).toBe(false);
  });
  it("refuses an open handover without a reason, allows it with one", () => {
    const c = mkCase([task({ id: "h" })]);
    expect(checkClose(c).ok).toBe(false);
    expect(checkClose(c, "  ").ok).toBe(false);
    expect(checkClose(c, "Project cancelled")).toEqual({ ok: true, overridden: true });
  });
  it("refuses a closed case", () => {
    expect(checkClose(mkCase([], { state: "DONE" })).ok).toBe(false);
  });
});

describe("who may see and do what", () => {
  const c = mkCase([task({ id: "h", successorId: "succ" }), task({ id: "a", kind: "ACCESS", ownerId: "it" }), task({ id: "s", kind: "ASSET", ownerId: "leaver" })]);
  it("Admin and Owner see everything", () => {
    expect(visibleTasks(viewer("ADMIN", "x"), c)).toHaveLength(3);
    expect(visibleTasks(viewer("SUPER_ADMIN", null), c)).toHaveLength(3);
  });
  it("a reporting-line relationship does not grant case access", () => {
    expect(visibleTasks(viewer("EMPLOYEE", "m", ["leaver"]), c)).toHaveLength(0);
    expect(canSeeCase(viewer("EMPLOYEE", "m2", ["other"]), c)).toBe(false);
  });
  it("an employee sees only tasks that name them", () => {
    expect(visibleTasks(viewer("EMPLOYEE", "succ"), c).map((t) => t.id)).toEqual(["h"]);
    expect(visibleTasks(viewer("EMPLOYEE", "it"), c).map((t) => t.id)).toEqual(["a"]);
    expect(visibleTasks(viewer("EMPLOYEE", "leaver"), c).map((t) => t.id)).toEqual(["h", "s"]);
  });
  it("an employee not involved cannot see the case or any task", () => {
    const v = viewer("EMPLOYEE", "nobody");
    expect(canSeeCase(v, c)).toBe(false);
    expect(visibleTasks(v, c)).toEqual([]);
  });
  it("only the named successor accepts; not an Admin, not the leaver, not twice", () => {
    const t = c.tasks[0];
    expect(canAcceptHandover(viewer("EMPLOYEE", "succ"), t, c)).toBe(true);
    expect(canAcceptHandover(viewer("ADMIN", "adm"), t, c)).toBe(false);
    expect(canAcceptHandover(viewer("EMPLOYEE", "leaver"), t, c)).toBe(false);
    expect(canAcceptHandover(viewer("EMPLOYEE", "succ"), { ...t, successorAcceptedAt: new Date() }, c)).toBe(false);
    expect(canAcceptHandover(viewer("EMPLOYEE", "leaver"), { ...t, successorId: "leaver" }, c)).toBe(false);
  });
  it("only the owner or an Admin completes a task", () => {
    expect(canCompleteTask(viewer("EMPLOYEE", "leaver"), c.tasks[2])).toBe(true);
    expect(canCompleteTask(viewer("EMPLOYEE", "succ"), c.tasks[2])).toBe(false);
    expect(canCompleteTask(viewer("EMPLOYEE", "m", ["leaver"]), c.tasks[2])).toBe(false);
    expect(canCompleteTask(viewer("ADMIN", null), c.tasks[2])).toBe(true);
  });
});
