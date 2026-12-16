import { describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";
vi.mock("server-only", () => ({}));
import { isDatabaseUnreachable } from "@/server/org/setup";
import { describeDatabaseUrl } from "@/server/database-config";

const known = (code: string, kind?: string) => new Prisma.PrismaClientKnownRequestError("x", { code, clientVersion: "7", meta: kind ? { driverAdapterError: { cause: { kind } } } : undefined });

describe("unreachable office database detection (issue #13)", () => {
  it("treats connection-level failures as unreachable", () => {
    for (const code of ["P1000", "P1001", "P1003"]) expect(isDatabaseUnreachable(known(code))).toBe(true);
    for (const kind of ["DatabaseNotReachable", "DatabaseDoesNotExist", "AuthenticationFailed"]) expect(isDatabaseUnreachable(known("P2010", kind))).toBe(true);
  });
  it("leaves query and data errors alone", () => {
    expect(isDatabaseUnreachable(known("P2021"))).toBe(false);
    expect(isDatabaseUnreachable(known("P2002"))).toBe(false);
    expect(isDatabaseUnreachable(known("P2010", "UniqueConstraintViolation"))).toBe(false);
    expect(isDatabaseUnreachable(new Error("boom"))).toBe(false);
  });
  it("describes a database without its credentials", () => {
    expect(describeDatabaseUrl("postgresql://user:secret@localhost:5432/orq_office")).toBe("localhost:5432/orq_office");
    expect(describeDatabaseUrl("not a url")).toBeNull();
    expect(describeDatabaseUrl(undefined)).toBeNull();
  });
});
