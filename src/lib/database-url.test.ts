import { describe, expect, it } from "vitest";
import { buildDatabaseUrl, DATABASE_PRESETS, maskDatabaseUrl } from "./database-url";
import { parseLocalDatabase } from "@/server/office-bootstrap";

describe("setup database URL helpers (issue #14)", () => {
  it("builds URLs that local setup accepts for every preset with a user", () => {
    for (const p of DATABASE_PRESETS.filter((p) => p.id !== "custom")) {
      const url = buildDatabaseUrl({ user: p.user || "me", password: "pw", port: p.port, database: p.database });
      expect(parseLocalDatabase(url), p.id).toBe(url);
    }
  });
  it("encodes special characters in the password", () => {
    const url = buildDatabaseUrl({ user: "orq", password: "p@ss:w/rd#1", port: "5432", database: "orqestra" });
    expect(url).toBe("postgresql://orq:p%40ss%3Aw%2Frd%231@localhost:5432/orqestra");
    expect(decodeURIComponent(new URL(url).password)).toBe("p@ss:w/rd#1");
    expect(parseLocalDatabase(url)).toBe(url);
  });
  it("hides the password when shown", () => {
    expect(maskDatabaseUrl("postgresql://orq:secret@localhost:5432/orqestra")).toBe("postgresql://orq:•••@localhost:5432/orqestra");
    expect(maskDatabaseUrl("postgresql://orq@localhost:5432/orqestra")).toBe("postgresql://orq@localhost:5432/orqestra");
  });
});
