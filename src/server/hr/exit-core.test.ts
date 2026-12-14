import { describe, expect, it } from "vitest";
import type { CaseRecord, NewTask, TaskRecord, Viewer } from "@/lib/exit-rules";
import { acceptSuccessorCore, assignSuccessorCore, closeCaseCore, ExitError, openCase, setTaskStateCore, type EmployeeInfo, type ExitStore } from "@/server/hr/exit-core";

function memStore(emps: EmployeeInfo[]) {
  const employees = new Map(emps.map((e) => [e.id, { ...e }]));
  const cases = new Map<string, CaseRecord>();
  let n = 0;
  const store: ExitStore = {
    loadEmployee: async (id) => employees.get(id) ?? null,
    hasOpenCase: async (id) => [...cases.values()].some((c) => c.employeeId === id && c.state === "OPEN"),
    insertCase: async (i) => {
      const id = `case${++n}`;
      cases.set(id, { id, employeeId: i.employeeId, lastWorkingDay: i.lastWorkingDay, reasonCode: i.reasonCode, state: "OPEN",
        tasks: i.tasks.map((t: NewTask, k): TaskRecord => ({ id: `${id}-t${k}`, caseId: id, ...t, successorId: null, successorAcceptedAt: null, state: "OPEN" })) });
      employees.get(i.employeeId)!.status = "ON_NOTICE";
      return { id };
    },
    loadCase: async (id) => cases.get(id) ?? null,
    loadCaseByTask: async (tid) => [...cases.values()].find((c) => c.tasks.some((t) => t.id === tid)) ?? null,
    saveTask: async (tid, patch) => { for (const c of cases.values()) for (const t of c.tasks) if (t.id === tid) Object.assign(t, patch); },
    finishCase: async (cid, eid) => { cases.get(cid)!.state = "DONE"; employees.get(eid)!.status = "EXITED"; },
  };
  return { store, employees, cases };
}
const admin: Viewer = { role: "ADMIN", employeeId: "adm", reportIds: new Set() };
const mgr: Viewer = { role: "EMPLOYEE", employeeId: "mgr", reportIds: new Set(["leaver"]) };
const emp = (id: string): Viewer => ({ role: "EMPLOYEE", employeeId: id, reportIds: new Set() });
const people: EmployeeInfo[] = ["adm", "mgr", "leaver", "succ", "other"].map((id) => ({ id, status: "ACTIVE", role: "EMPLOYEE" }));
const input = { employeeId: "leaver", lastWorkingDay: "2026-12-17", reasonCode: "resignation", responsibilities: ["Client portal"] };

async function opened() {
  const m = memStore(people);
  const { id } = await openCase(m.store, admin, input, "2026-12-09");
  return { ...m, id, handover: m.cases.get(id)!.tasks[0] };
}

describe("openCase", () => {
  it("creates template tasks and puts the employee on notice", async () => {
    const m = memStore(people);
    const r = await openCase(m.store, admin, input, "2026-12-09");
    expect(r.taskCount).toBe(4);
    expect(m.employees.get("leaver")!.status).toBe("ON_NOTICE");
  });
  it("is Admin only, and rejects bad input, past dates, duplicates, the Owner and people who left", async () => {
    const m = memStore([...people, { id: "own", status: "ACTIVE", role: "SUPER_ADMIN" }, { id: "gone", status: "EXITED", role: "EMPLOYEE" }]);
    await expect(openCase(m.store, mgr, input, "2026-12-09")).rejects.toThrow(ExitError);
    await expect(openCase(m.store, admin, { ...input, reasonCode: "nope" }, "2026-12-09")).rejects.toThrow(ExitError);
    await expect(openCase(m.store, admin, input, "2026-12-18")).rejects.toThrow(/past/);
    await expect(openCase(m.store, admin, { ...input, employeeId: "own" }, "2026-12-09")).rejects.toThrow(/Owner/);
    await expect(openCase(m.store, admin, { ...input, employeeId: "gone" }, "2026-12-09")).rejects.toThrow(/left/);
    await openCase(m.store, admin, input, "2026-12-09");
    await expect(openCase(m.store, admin, input, "2026-12-09")).rejects.toThrow(/already/);
  });
});

describe("successor", () => {
  it("Admin assigns; the departing person cannot be successor; employees cannot assign", async () => {
    const { store, handover } = await opened();
    await expect(assignSuccessorCore(store, admin, handover.id, "leaver")).rejects.toThrow(/own successor/);
    await expect(assignSuccessorCore(store, emp("other"), handover.id, "succ")).rejects.toThrow(/Admin or the manager/);
    await assignSuccessorCore(store, admin, handover.id, "succ");
    expect((await store.loadCaseByTask(handover.id))!.tasks[0].successorId).toBe("succ");
  });
  it("only handover tasks take a successor", async () => {
    const { store, cases, id } = await opened();
    await expect(assignSuccessorCore(store, admin, cases.get(id)!.tasks[1].id, "succ")).rejects.toThrow(/handover/);
  });
  it("accept works only for the named successor", async () => {
    const { store, handover } = await opened();
    await assignSuccessorCore(store, admin, handover.id, "succ");
    await expect(acceptSuccessorCore(store, admin, handover.id, new Date())).rejects.toThrow(/named successor/);
    await expect(acceptSuccessorCore(store, emp("other"), handover.id, new Date())).rejects.toThrow(/named successor/);
    await expect(acceptSuccessorCore(store, emp("leaver"), handover.id, new Date())).rejects.toThrow(/named successor/);
    const at = new Date();
    await acceptSuccessorCore(store, emp("succ"), handover.id, at);
    expect((await store.loadCaseByTask(handover.id))!.tasks[0].successorAcceptedAt).toBe(at);
    await expect(acceptSuccessorCore(store, emp("succ"), handover.id, at)).rejects.toThrow(ExitError);
  });
  it("changing the successor clears the acceptance", async () => {
    const { store, handover } = await opened();
    await assignSuccessorCore(store, admin, handover.id, "succ");
    await acceptSuccessorCore(store, emp("succ"), handover.id, new Date());
    await assignSuccessorCore(store, admin, handover.id, "other");
    expect((await store.loadCaseByTask(handover.id))!.tasks[0].successorAcceptedAt).toBeNull();
  });
});

describe("tasks and closing", () => {
  it("the owner or an Admin marks done; others cannot", async () => {
    const { store, cases, id } = await opened();
    const asset = cases.get(id)!.tasks.find((t) => t.kind === "ASSET")!;
    await expect(setTaskStateCore(store, emp("succ"), asset.id, "DONE")).rejects.toThrow(ExitError);
    await setTaskStateCore(store, emp("leaver"), asset.id, "DONE");
    expect(asset.state).toBe("DONE");
    await setTaskStateCore(store, admin, asset.id, "OPEN");
    expect(asset.state).toBe("OPEN");
  });
  it("refuses to close while a task is open, and the employee does not become EXITED", async () => {
    const { store, employees, id } = await opened();
    await expect(closeCaseCore(store, admin, id, undefined)).rejects.toThrow(ExitError);
    await expect(closeCaseCore(store, admin, id, "reason")).rejects.toThrow(/open tasks/);
    expect(employees.get("leaver")!.status).toBe("ON_NOTICE");
  });
  it("closes when everything is done: case DONE, employee EXITED; managers cannot close", async () => {
    const { store, employees, cases, id } = await opened();
    for (const t of cases.get(id)!.tasks) await setTaskStateCore(store, admin, t.id, "DONE");
    await expect(closeCaseCore(store, mgr, id, undefined)).rejects.toThrow(/Admin/);
    expect(employees.get("leaver")!.status).toBe("ON_NOTICE");
    const r = await closeCaseCore(store, admin, id, undefined);
    expect(r.overridden).toBe(false);
    expect(cases.get(id)!.state).toBe("DONE");
    expect(employees.get("leaver")!.status).toBe("EXITED");
    await expect(setTaskStateCore(store, admin, cases.get(id)!.tasks[0].id, "OPEN")).rejects.toThrow(/closed/);
  });
  it("closes with an open handover only with a reason", async () => {
    const { store, employees, cases, id } = await opened();
    for (const t of cases.get(id)!.tasks.filter((x) => x.kind !== "HANDOVER")) await setTaskStateCore(store, admin, t.id, "DONE");
    await expect(closeCaseCore(store, admin, id, "")).rejects.toThrow(/reason/);
    expect((await closeCaseCore(store, admin, id, "Project cancelled")).overridden).toBe(true);
    expect(employees.get("leaver")!.status).toBe("EXITED");
  });
});
