import { describe, expect, it } from "vitest";
import { initials, tintFor } from "./PersonAvatar";

describe("PersonAvatar helpers", () => {
  it("takes up to two initials", () => {
    expect(initials("Rafiq Hasan")).toBe("RH");
    expect(initials("  amina  ")).toBe("A");
    expect(initials("Md. Kabir Uddin Khan")).toBe("MK");
  });
  it("keeps the same tint for the same name", () => {
    expect(tintFor("Rafiq Hasan")).toBe(tintFor("Rafiq Hasan"));
    expect(tintFor("Rafiq Hasan")).toMatch(/^#[0-9A-F]{6}$/);
  });
});
