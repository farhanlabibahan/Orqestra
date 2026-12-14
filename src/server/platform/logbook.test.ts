import { beforeEach, describe, expect, it, vi } from "vitest";
import { listLogbook, pruneLogbook, recordLogbookEvent } from "@/server/platform/logbook";

const { create, findMany, deleteMany, getSignedInUser, dbForWorkspace } = vi.hoisted(() => ({
  create: vi.fn(),
  findMany: vi.fn(),
  deleteMany: vi.fn(),
  getSignedInUser: vi.fn(),
  dbForWorkspace: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/server/db", () => ({ db: { event: { create, findMany, deleteMany } }, dbForWorkspace }));
vi.mock("@/server/current-user", () => ({ getSignedInUser }));

beforeEach(() => vi.resetAllMocks());

describe("recordLogbookEvent", () => {
  it("stores only the allowlisted event code and generated reference", async () => {
    // Extra JS arguments must never reach storage, even from untyped callers.
    const reference = await Reflect.apply(recordLogbookEvent, undefined, [
      "invite.delivery_failed",
      { token: "raw-secret", payload: "employee@email.example" },
    ]);
    expect(reference).toMatch(/^LB-[a-f0-9-]{36}$/);
    expect(create).toHaveBeenCalledExactlyOnceWith({
      data: { verb: "logbook.invite.delivery_failed", subjectType: "Logbook", subjectId: reference },
      select: { id: true },
    });
  });

  it("does not store unrecognized codes", async () => {
    expect(await Reflect.apply(recordLogbookEvent, undefined, ["password-is-secret"])).toBeNull();
    expect(create).not.toHaveBeenCalled();
  });

  it("does not propagate storage failures to the workflow", async () => {
    create.mockRejectedValueOnce(new Error("postgres://secret"));
    await expect(recordLogbookEvent("invite.delivery_failed")).resolves.toBeNull();
  });
});

const now = new Date("2026-12-14T12:00:00.000Z");
const ref = "LB-2f5dab4e-fde5-4ec0-8150-ba94ef67d99e";
const recent = { at: now, verb: "logbook.invite.delivery_failed", subjectId: ref };

describe("pruneLogbook", () => {
  it("deletes a bounded batch of expired diagnostic rows only", async () => {
    deleteMany.mockResolvedValue({ count: 7 });
    await expect(pruneLogbook(now)).resolves.toBe(7);
    expect(deleteMany).toHaveBeenCalledExactlyOnceWith({
      where: { subjectType: "Logbook", at: { lt: new Date("2026-11-14T12:00:00.000Z") } },
      limit: 1000,
    });
  });
});

describe("listLogbook", () => {
  beforeEach(() => {
    getSignedInUser.mockResolvedValue({ id: "viewer", role: "SUPER_ADMIN", locale: "en", workspace: "demo" });
    dbForWorkspace.mockReturnValue({ event: { findMany } });
  });

  it("reads the signed-in workspace rather than the process default", async () => {
    findMany.mockResolvedValue([]);
    await listLogbook({}, now);
    expect(dbForWorkspace).toHaveBeenCalledExactlyOnceWith("demo");
  });

  it.each([undefined, "EMPLOYEE", "ADMIN", "OWNER"])("denies %s before touching events", async (role) => {
    getSignedInUser.mockResolvedValue(role ? { id: "viewer", role, locale: "en" } : null);
    await expect(listLogbook({}, now)).rejects.toMatchObject({ name: "Forbidden" });
    expect(findMany).not.toHaveBeenCalled();
  });

  it("projects allowlisted diagnostics only, even if a row contains metadata", async () => {
    findMany.mockResolvedValue([
      { ...recent, meta: { token: "raw-secret" }, actorId: "sensitive" },
      { ...recent, subjectId: "not-an-internal-reference" },
      { ...recent, verb: "logbook.fake_code" },
    ]);
    const result = await listLogbook({}, now);
    expect(result.rows).toEqual([{
      at: now.toISOString(), code: "invite.delivery_failed", reference: ref,
      severity: "error", subsystem: "invite", outcome: "Failed",
    }]);
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      select: { at: true, verb: true, subjectId: true },
      orderBy: [{ at: "desc" }, { id: "desc" }],
      where: expect.objectContaining({
        subjectType: "Logbook",
        at: { gte: new Date("2026-11-14T12:00:00.000Z"), lte: now },
      }),
    }));
  });

  it("intersects filters using exact reference lookup and inclusive UTC calendar dates", async () => {
    findMany.mockResolvedValue([]);
    await listLogbook({ subsystem: "invite", severity: "error", reference: ref.toUpperCase(), from: "2026-12-01", to: "2026-12-02", page: "2" }, now);
    expect(findMany).toHaveBeenCalledExactlyOnceWith({
      where: {
        subjectType: "Logbook", subjectId: ref, verb: { in: ["logbook.invite.delivery_failed"] },
        at: { gte: new Date("2026-12-01T00:00:00.000Z"), lt: new Date("2026-12-03T00:00:00.000Z"), lte: now },
      },
      orderBy: [{ at: "desc" }, { id: "desc" }],
      select: { at: true, verb: true, subjectId: true }, skip: 50, take: 51,
    });
  });

  it.each([
    { from: "2026-02-30" }, { from: "2026-12-04", to: "2026-12-03" },
    { severity: "critical" }, { subsystem: ["auth", "agent"] }, { reference: "secret" },
    { page: "9000000" }, { page: "2.5" }, { page: "0" },
  ])("does not query for malformed filters: %j", async (filters) => {
    expect(await listLogbook(filters, now)).toMatchObject({ rows: [], invalid: true });
    expect(findMany).not.toHaveBeenCalled();
  });

  it.each([["1", true], ["100", false]] as const)("caps pages and lookahead for page %s", async (page, hasOlder) => {
    findMany.mockResolvedValue(Array.from({ length: 51 }, () => recent));
    const result = await listLogbook({ page }, now);
    expect(result.rows).toHaveLength(50);
    expect(result.hasOlder).toBe(hasOlder);
  });
});
