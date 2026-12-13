import { describe, expect, it } from "vitest";
import { readVersionDetails } from "./versions";

describe("agent version details", () => {
  it("preserves authored version metadata", () => {
    const details = {
      authorId: "draft-author",
      promptVersion: "compile-agent-v1",
      assumptions: ["Weekdays use organisation policy"],
      unsupported: ["Outside addresses"],
      reviewState: "draft",
    };
    expect(readVersionDetails(details, "definition-author")).toEqual(details);
  });

  it("reads assumptions on versions created before version metadata was added", () => {
    expect(readVersionDetails(["Weekdays", 1], "definition-author")).toEqual({
      authorId: "definition-author",
      promptVersion: "unknown",
      assumptions: ["Weekdays"],
      unsupported: [],
      reviewState: "draft",
    });
  });
});
