import { describe, expect, it } from "vitest";
import { STAGES, stageLabel } from "./stages";

describe("stages", () => {
  it("has the six fixed stages in order", () => {
    expect([...STAGES]).toEqual(["APPLIED", "SCREEN", "INTERVIEW", "OFFER", "HIRED", "REJECTED"]);
  });
  it("labels each stage and passes unknown values through", () => {
    for (const s of STAGES) expect(stageLabel(s)).not.toBe(s.toLowerCase());
    expect(stageLabel("OTHER")).toBe("OTHER");
  });
});
