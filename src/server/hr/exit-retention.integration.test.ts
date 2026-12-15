import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { closeExitCase } from "./exit";
import { purgeExpiredExitCases } from "./exit-retention";

const { requireRole } = vi.hoisted(() => ({ requireRole: vi.fn() }));
vi.mock("@/server/guard", () => ({ requireRole }));
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("exit retention with PostgreSQL", () => {
  const prefix = `aud006-${crypto.randomUUID()}`;
  const actorId = `${prefix}-admin`, userId = `${prefix}-user`, employeeId = `${prefix}-employee`;
  const ids = ["close", "late", "old", "boundary", "legacy", "unknown", "open", "race"].map((name) => `${prefix}-${name}`);
  const now = new Date("2026-12-15T12:00:00.000Z");

  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    process.env.DEMO_ENABLED = "0";
    await db.user.createMany({ data: [
      { id: actorId, name: "Admin fixture", email: `${actorId}@test.invalid`, role: "ADMIN" },
      { id: userId, name: "Employee fixture", email: `${userId}@test.invalid`, role: "EMPLOYEE" },
    ] });
    await db.employee.create({ data: { id: employeeId, userId, title: "Fixture", startDate: new Date("2020-01-01") } });
    requireRole.mockResolvedValue({ id: actorId, role: "ADMIN", locale: "en" });
  });

  afterAll(async () => {
    vi.useRealTimers();
    await db.event.deleteMany({ where: { subjectId: { in: ids } } });
    await db.exitTask.deleteMany({ where: { caseId: { in: ids } } });
    await db.exitCase.deleteMany({ where: { id: { in: ids } } });
    await db.employee.deleteMany({ where: { id: employeeId } });
    await db.user.deleteMany({ where: { id: { in: [actorId, userId] } } });
    await db.$disconnect();
  });

  it("records actual closure with employee deactivation and preserves it on a repeated close", async () => {
    await db.exitCase.create({ data: { id: ids[0], employeeId, lastWorkingDay: new Date("2024-01-01"), reasonCode: "other" } });
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(now);
    try {
      await closeExitCase(ids[0]);
      const closed = await db.exitCase.findUniqueOrThrow({ where: { id: ids[0] } });
      expect(closed).toMatchObject({ state: "DONE", closedAt: now, legacyRetentionAnchorAt: null });
      expect((await db.user.findUniqueOrThrow({ where: { id: userId } })).active).toBe(false);
      await expect(closeExitCase(ids[0])).rejects.toThrow();
      expect((await db.exitCase.findUniqueOrThrow({ where: { id: ids[0] } })).closedAt).toEqual(now);
      expect(await db.event.count({ where: { subjectId: ids[0], verb: "exit.closed" } })).toBe(1);
    } finally { vi.useRealTimers(); }
  });

  it("retains late, open, unknown and boundary cases, purges only due cases, and is repeatable", async () => {
    const make = (id: string, state: "OPEN" | "DONE", closedAt: Date | null, legacyRetentionAnchorAt: Date | null = null) => ({ id, employeeId, state, closedAt, legacyRetentionAnchorAt, lastWorkingDay: new Date("2020-01-01"), reasonCode: "other" });
    await db.exitCase.createMany({ data: [
      make(ids[1], "DONE", new Date("2026-12-14T12:00:00Z")),
      make(ids[2], "DONE", new Date("2025-12-15T11:59:59Z")),
      make(ids[3], "DONE", new Date("2025-12-15T12:00:00Z")),
      make(ids[4], "DONE", null, new Date("2026-12-01T00:00:00Z")),
      make(ids[5], "DONE", null),
      make(ids[6], "OPEN", new Date("2020-01-01")),
    ] });
    await db.exitTask.create({ data: { caseId: ids[2], kind: "ASSET", title: "Old task" } });
    await db.event.create({ data: { verb: "exit.closed", subjectType: "ExitCase", subjectId: ids[2] } });
    expect(await purgeExpiredExitCases(db, now)).toBe(1);
    expect(await db.exitCase.findUnique({ where: { id: ids[2] } })).toBeNull();
    expect(await db.exitTask.count({ where: { caseId: ids[2] } })).toBe(0);
    expect(await db.event.count({ where: { subjectId: ids[2], verb: "exit.closed" } })).toBe(1);
    for (const id of [ids[0], ids[1], ids[3], ids[4], ids[5], ids[6]]) expect(await db.exitCase.findUnique({ where: { id } })).not.toBeNull();
    expect(await purgeExpiredExitCases(db, now)).toBe(0);
    expect(await purgeExpiredExitCases(db, new Date(now.getTime() + 1))).toBe(1);
    expect(await db.exitCase.findUnique({ where: { id: ids[3] } })).toBeNull();
    expect(await purgeExpiredExitCases(db, new Date("2027-12-01T00:00:00.000Z"))).toBe(0);
    expect(await purgeExpiredExitCases(db, new Date("2027-12-01T00:00:00.001Z"))).toBe(1);
    expect(await db.exitCase.findUnique({ where: { id: ids[4] } })).toBeNull();
    expect(await db.exitCase.findUnique({ where: { id: ids[5] } })).not.toBeNull();
  });

  it("does not purge a case whose state changes while the deletion waits for its lock", async () => {
    await db.exitCase.create({ data: { id: ids[7], employeeId, state: "DONE", closedAt: new Date("2020-01-01"), lastWorkingDay: new Date("2020-01-01"), reasonCode: "other" } });
    let release!: () => void;
    let locked!: () => void;
    const waitForRelease = new Promise<void>((resolve) => { release = resolve; });
    const lockAcquired = new Promise<void>((resolve) => { locked = resolve; });
    const update = db.$transaction(async (tx) => {
      await tx.exitCase.update({ where: { id: ids[7] }, data: { state: "OPEN" } });
      locked();
      await waitForRelease;
    });
    await lockAcquired;
    const purge = purgeExpiredExitCases(db, now);
    let waiting = false;
    try {
      for (let attempt = 0; attempt < 40 && !waiting; attempt++) {
        const rows = await db.$queryRaw<{ waiting: boolean }[]>`
          SELECT EXISTS (SELECT 1 FROM pg_stat_activity WHERE wait_event_type = 'Lock'
            AND query LIKE ${'%SELECT id FROM "ExitCase"%'}) AS waiting`;
        waiting = rows[0]?.waiting ?? false;
        if (!waiting) await new Promise((resolve) => setTimeout(resolve, 50));
      }
      expect(waiting).toBe(true);
    } finally { release(); }
    await update;
    expect(await purge).toBe(0);
    expect((await db.exitCase.findUniqueOrThrow({ where: { id: ids[7] } })).state).toBe("OPEN");
  });
});
