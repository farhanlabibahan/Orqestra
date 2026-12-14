import { describe, expect, it } from "vitest";
import { DEFAULT_POLICY } from "@/lib/hr-policy";
import { HANDOVER_SPEC, LATE_SPEC, LEAVE_CHASER_SPEC } from "@/server/ai/providers/fixtures";
import { buildWhere } from "./query";

const date = (day: string) => new Date(`${day}T00:00:00.000Z`);
const instant = new Date("2026-12-16T21:00:00.000Z"); // Thursday in Dhaka.

describe("agent query filters", () => {
  function build(spec: unknown, holidays = new Set<string>()) {
    return buildWhere(spec, DEFAULT_POLICY, holidays, instant);
  }

  it("uses the organisation’s local day for calendar dates", () => {
    expect(build(LATE_SPEC)).toEqual({ AND: [{ late: true }, { workDate: date("2026-12-17") }] });
  });

  it("uses an instant for the timestamp cutoff", () => {
    expect(build(LEAVE_CHASER_SPEC)).toEqual({
      AND: [{ state: "PENDING" }, { createdAt: { lt: new Date("2026-12-14T21:00:00.000Z") } }],
    });
  });

  it("joins nested paths and skips weekends and holidays for a working-day deadline", () => {
    const spec = { ...HANDOVER_SPEC, scope: { departmentIds: ["engineering"] } };
    expect(build(spec, new Set(["2026-12-20"]))).toEqual({
      AND: [
        { kind: "HANDOVER" },
        { state: "OPEN" },
        { successorAcceptedAt: null },
        { case: { lastWorkingDay: { gte: date("2026-12-17"), lte: date("2026-12-27") } } },
        { case: { employee: { departmentId: { in: ["engineering"] } } } },
      ],
    });
  });

  it.each(["employee.user.email", "__proto__", "constructor"])("rejects undeclared field %s", (field) => {
    expect(() => build({ ...LATE_SPEC, conditions: [{ field, op: "eq", value: true }] })).toThrow("is not a field");
  });
});
