import { describe, expect, it } from "vitest";

// Runs only against a real database: TEST_DATABASE_URL=... npx vitest run src/server/hr/exit.integration
// The database functions need a signed-in session, so this checks the seeded exit case shape that the pages rely on.
describe.skipIf(!process.env.TEST_DATABASE_URL)("exit case in the database", () => {
  it("the seeded case has handover, access, asset and knowledge tasks and an unaccepted handover", async () => {
    const { db } = await import("@/server/db");
    const c = await db.exitCase.findFirst({ include: { tasks: true } });
    expect(c).not.toBeNull();
    expect(new Set(c!.tasks.map((t) => t.kind))).toEqual(new Set(["HANDOVER", "ACCESS", "ASSET", "KNOWLEDGE"]));
    expect(c!.tasks.some((t) => t.kind === "HANDOVER" && !t.successorAcceptedAt)).toBe(true);
  });
});
