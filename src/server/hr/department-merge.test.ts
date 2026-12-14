import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Forbidden } from "@/server/guard";
import { DepartmentError, listManagedDepartments, mergeDepartments, renameDepartment } from "./departments";

const mocks = vi.hoisted(() => {
  const tx = {
    $queryRaw: vi.fn(),
    agentDefinition: { findMany: vi.fn() },
    department: { findMany: vi.fn(), update: vi.fn() },
    employee: { updateMany: vi.fn() },
    job: { updateMany: vi.fn() },
    event: { create: vi.fn() },
  };
  return { user: vi.fn(), findMany: vi.fn(), tx, transaction: vi.fn((fn: (client: typeof tx) => unknown) => fn(tx)) };
});
vi.mock("@/server/current-user", () => ({ getSignedInUser: mocks.user }));
vi.mock("@/server/db", () => ({ db: { department: { findMany: mocks.findMany }, $transaction: mocks.transaction } }));
const input = { sourceId: "source", targetId: "target", confirmation: "Legacy", expectedTargetName: "People" };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.tx.agentDefinition.findMany.mockResolvedValue([]);
  mocks.user.mockResolvedValue({ id: "actor", role: "SUPER_ADMIN", locale: "en" });
  mocks.tx.department.findMany.mockResolvedValue([
    { id: "source", name: "Legacy", mergedIntoId: null },
    { id: "target", name: "People", mergedIntoId: null },
  ]);
  mocks.tx.employee.updateMany.mockResolvedValue({ count: 4 });
  mocks.tx.job.updateMany.mockResolvedValue({ count: 2 });
  mocks.tx.department.update.mockResolvedValue({ id: "source", name: "Legacy" });
});

describe("mergeDepartments", () => {
  it("moves every employee and matching job, preserves the source, and audits under ordered row locks in a read-committed transaction", async () => {
    const result = await mergeDepartments(input);
    expect(result).toEqual({ sourceId: "source", targetId: "target", sourceName: "Legacy", targetName: "People", employeesMoved: 4, jobsUpdated: 2 });
    expect(mocks.transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
    expect(mocks.tx.employee.updateMany).toHaveBeenCalledWith({ where: { departmentId: "source" }, data: { departmentId: "target" } });
    expect(mocks.tx.job.updateMany).toHaveBeenCalledWith({ where: { department: "Legacy" }, data: { department: "People" } });
    expect(mocks.tx.department.update).toHaveBeenCalledWith({ where: { id: "source", mergedIntoId: null }, data: { mergedIntoId: "target", mergedAt: expect.any(Date) } });
    expect(mocks.tx.event.create).toHaveBeenCalledWith({ data: { actorId: "actor", verb: "department.merged", subjectType: "Department", subjectId: "source", meta: result } });
  });
});

describe("merge validation and failures", () => {
  it.each(["ADMIN", "EMPLOYEE", null])("denies %s before database work", async (role) => {
    mocks.user.mockResolvedValue(role ? { id: "other", role, locale: "en" } : null);
    await expect(mergeDepartments(input)).rejects.toBeInstanceOf(Forbidden);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it.each([{ sourceId: null }, { targetId: 1 }, { sourceId: " " }, { targetId: "" }, { targetId: "source" }])("rejects invalid ids %j", async (override) => {
    await expect(mergeDepartments({ ...input, ...override })).rejects.toBeInstanceOf(DepartmentError);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it.each([{ confirmation: " Legacy" }, { confirmation: "legacy" }, { confirmation: null }, { expectedTargetName: "Old target" }, { expectedTargetName: null }])("requires exact confirmation and target name %j", async (override) => {
    await expect(mergeDepartments({ ...input, ...override })).rejects.toBeInstanceOf(DepartmentError);
    expect(mocks.tx.employee.updateMany).not.toHaveBeenCalled();
    expect(mocks.tx.event.create).not.toHaveBeenCalled();
  });
  it.each(["source", "target"])("rejects missing %s", async (id) => {
    const rows = await mocks.tx.department.findMany();
    mocks.tx.department.findMany.mockResolvedValue(rows.filter((row: { id: string }) => row.id !== id));
    await expect(mergeDepartments(input)).rejects.toThrow(/no longer exists/);
    expect(mocks.tx.employee.updateMany).not.toHaveBeenCalled();
  });
  it.each(["source", "target"])("rejects already merged %s", async (id) => {
    const rows = await mocks.tx.department.findMany();
    mocks.tx.department.findMany.mockResolvedValue(rows.map((row: { id: string }) => row.id === id ? { ...row, mergedIntoId: "elsewhere" } : row));
    await expect(mergeDepartments(input)).rejects.toThrow(/already been merged/);
    expect(mocks.tx.employee.updateMany).not.toHaveBeenCalled();
  });
  it.each(["P2034", "P2025"])("reports concurrency conflicts %s without retrying", async (code) => {
    mocks.transaction.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError("conflict", { code, clientVersion: "test" }));
    await expect(mergeDepartments(input)).rejects.toThrow(/Refresh and confirm again/);
    expect(mocks.transaction).toHaveBeenCalledOnce();
  });
  it("propagates audit failure out of the transaction", async () => {
    mocks.tx.event.create.mockRejectedValueOnce(new Error("audit unavailable"));
    await expect(mergeDepartments(input)).rejects.toThrow("audit unavailable");
  });
  it("stops before marking or auditing if job reassignment fails", async () => {
    mocks.tx.job.updateMany.mockRejectedValueOnce(new Error("write failed"));
    await expect(mergeDepartments(input)).rejects.toThrow("write failed");
    expect(mocks.tx.department.update).not.toHaveBeenCalled();
    expect(mocks.tx.event.create).not.toHaveBeenCalled();
  });
});

describe("merged department management", () => {
  it("uses an active-only conditional update when renaming", async () => {
    await renameDepartment("source", "Renamed");
    expect(mocks.tx.department.update).toHaveBeenCalledWith({ where: { id: "source", mergedIntoId: null }, data: { name: "Renamed" } });
  });
  it("does not audit a rejected merged-department rename", async () => {
    mocks.tx.department.update.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError("merged", { code: "P2025", clientVersion: "test" }));
    await expect(renameDepartment("source", "Renamed")).rejects.toBeInstanceOf(DepartmentError);
    expect(mocks.tx.event.create).not.toHaveBeenCalled();
  });
  it.each([false, true])("lists metadata and counts, includeMerged=%s", async (includeMerged) => {
    await listManagedDepartments(includeMerged);
    expect(mocks.findMany).toHaveBeenCalledWith({
      where: includeMerged ? {} : { mergedIntoId: null }, orderBy: { name: "asc" },
      select: { id: true, name: true, mergedIntoId: true, mergedAt: true, mergedInto: { select: { id: true, name: true } }, _count: { select: { employees: true } } },
    });
  });
  it("defaults to active departments", async () => {
    await listManagedDepartments();
    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { mergedIntoId: null } }));
  });
});

describe("merge safeguards", () => {
  it("locks department rows in deterministic order before reading active state", async () => {
    await mergeDepartments(input);
    expect(mocks.tx.$queryRaw).toHaveBeenCalledOnce();
    const query = mocks.tx.$queryRaw.mock.calls[0][0];
    expect(query.sql).toContain('ORDER BY "id" FOR UPDATE');
    expect(query.values).toEqual(["source", "target"]);
    expect(mocks.tx.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(mocks.tx.department.findMany.mock.invocationCallOrder[0]);
  });
  it("blocks live scoped agents without modifying their versions", async () => {
    mocks.tx.agentDefinition.findMany.mockResolvedValue([{ name: "Payroll check", versions: [{ spec: { scope: { departmentIds: ["source"] } } }] }]);
    await expect(mergeDepartments(input)).rejects.toThrow(/Payroll check/);
    expect(mocks.tx.employee.updateMany).not.toHaveBeenCalled();
    expect(mocks.tx.event.create).not.toHaveBeenCalled();
  });
  it("allows unrelated and unscoped live agents", async () => {
    mocks.tx.agentDefinition.findMany.mockResolvedValue([{ name: "Other", versions: [{ spec: { scope: { departmentIds: ["target"] } } }] }, { name: "Global", versions: [{ spec: {} }] }]);
    await expect(mergeDepartments(input)).resolves.toHaveProperty("employeesMoved", 4);
  });
});