import { describe, expect, it, vi } from "vitest";
import pg from "pg";
import { validateDemoTargets, verifyDemoDatabases } from "./database-safety";

const real = "postgresql://real:password@127.0.0.1:5432/company";
describe("demo database safety", () => {
  it("accepts distinct local targets", () => {
    expect(validateDemoTargets(real, "postgresql://demo:password@127.0.0.1:5432/company_demo")).toBe("company_demo");
  });
  it.each([
    "postgresql://other:password@127.0.0.1:5432/company",
    "postgresql://demo:password@localhost:5432/company_demo",
    "postgresql://demo:password@remote.example:5432/company_demo",
    "postgresql://demo:password@localhost:5432/company_demo?host=remote.example",
    "postgresql://demo:password@localhost:5433/company_demo",
  ])("rejects unsafe target %s", target => expect(() => validateDemoTargets(real, target)).toThrow());
  it("fails closed when database identity cannot be read", async () => {
    await expect(verifyDemoDatabases("postgresql://a:b@127.0.0.1:1/company", "postgresql://a:b@127.0.0.1:1/demo")).rejects.toThrow();
  });
  it("rejects distinct connection URLs that resolve to the same database", async () => {
    const connect = vi.spyOn(pg.Client.prototype, "connect").mockImplementation(async () => {});
    const query = vi.spyOn(pg.Client.prototype, "query").mockImplementation((async () => ({ rows: [{ name: "same" }] })) as unknown as typeof pg.Client.prototype.query);
    const end = vi.spyOn(pg.Client.prototype, "end").mockImplementation(async () => {});
    try {
      await expect(verifyDemoDatabases(real, "postgresql://other:password@127.0.0.1:5432/demo")).rejects.toThrow("same database");
      expect(end).toHaveBeenCalledTimes(2);
    } finally { connect.mockRestore(); query.mockRestore(); end.mockRestore(); }
  });
});
