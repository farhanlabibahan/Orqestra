import { describe, expect, it } from "vitest";
import { fitWithin, LOGO_MAX_EDGE } from "./compress-logo";

describe("logo resizing (issue #6)", () => {
  it("scales large images to fit the maximum edge, keeping the aspect ratio", () => {
    expect(fitWithin(4000, 2000)).toEqual({ width: LOGO_MAX_EDGE, height: LOGO_MAX_EDGE / 2 });
    expect(fitWithin(1000, 5000, 500)).toEqual({ width: 100, height: 500 });
  });
  it("never enlarges small images", () => {
    expect(fitWithin(120, 80)).toEqual({ width: 120, height: 80 });
  });
});
