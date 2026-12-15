import { describe, expect, it } from "vitest";
import { createClient } from "@/server/db";

// Runs only against a real database: TEST_DATABASE_URL=... npx vitest run src/server/hr/exit.integration
// Use only the explicitly supplied disposable database, and create this test's own fixture.
describe.skipIf(!process.env.TEST_DATABASE_URL)("exit case in the database", () => {
  it("persists handover, access, asset and knowledge tasks and an unaccepted handover", async () => {
    const db = createClient(process.env.TEST_DATABASE_URL!);
    try {
      await db.$transaction(async (tx) => {
        const user = await tx.user.create({ data: { email: `exit-${crypto.randomUUID()}@test.invalid`, name: "Exit fixture" } });
        const employee = await tx.employee.create({ data: { userId: user.id, title: "Fixture", startDate: new Date("2025-01-01") } });
        const c = await tx.exitCase.create({ data: {
          employeeId: employee.id, lastWorkingDay: new Date("2026-01-01"), reasonCode: "other",
          tasks: { create: ["HANDOVER", "ACCESS", "ASSET", "KNOWLEDGE"].map((kind) => ({ kind: kind as "HANDOVER" | "ACCESS" | "ASSET" | "KNOWLEDGE", title: kind })) },
        }, include: { tasks: true } });
        expect(new Set(c.tasks.map((t) => t.kind))).toEqual(new Set(["HANDOVER", "ACCESS", "ASSET", "KNOWLEDGE"]));
        expect(c.tasks.some((t) => t.kind === "HANDOVER" && !t.successorAcceptedAt)).toBe(true);
        await tx.exitTask.deleteMany({ where: { caseId: c.id } });
        await tx.exitCase.delete({ where: { id: c.id } });
        await tx.employee.delete({ where: { id: employee.id } });
        await tx.user.delete({ where: { id: user.id } });
      });
    } finally { await db.$disconnect(); }
  });
});
