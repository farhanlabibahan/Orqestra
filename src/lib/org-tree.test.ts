import { describe, expect, it } from "vitest";
import { descendants, wouldCreateLoop } from "@/lib/org-tree";

// ceo <- vp <- lead <- dev ; ceo <- vp2
const parent: Record<string, string | null> = { ceo: null, vp: "ceo", vp2: "ceo", lead: "vp", dev: "lead" };
const managerOf = (id: string) => parent[id];

describe("manager loop check (FR-M2-02)", () => {
  it("refuses a manager who is the person themselves", () => {
    expect(wouldCreateLoop("dev", "dev", managerOf)).toBe(true);
  });

  it("refuses a manager who reports to the person, directly or deeper", () => {
    expect(wouldCreateLoop("vp", "lead", managerOf)).toBe(true);
    expect(wouldCreateLoop("ceo", "dev", managerOf)).toBe(true);
  });

  it("allows a manager elsewhere in the tree, or none", () => {
    expect(wouldCreateLoop("dev", "vp2", managerOf)).toBe(false);
    expect(wouldCreateLoop("lead", "ceo", managerOf)).toBe(false);
    expect(wouldCreateLoop("dev", null, managerOf)).toBe(false);
  });

  it("does not spin forever on data that already has a loop", () => {
    const bad: Record<string, string> = { a: "b", b: "c", c: "b" };
    expect(wouldCreateLoop("z", "a", (id) => bad[id])).toBe(true);
  });
});

describe("descendants", () => {
  const people = Object.entries(parent).map(([id, managerId]) => ({ id, managerId }));

  it("lists direct and indirect reports and not the manager", () => {
    expect([...descendants("vp", people)].sort()).toEqual(["dev", "lead"]);
    expect([...descendants("ceo", people)].sort()).toEqual(["dev", "lead", "vp", "vp2"]);
  });

  it("is empty for someone with no reports", () => {
    expect(descendants("dev", people).size).toBe(0);
  });
});
