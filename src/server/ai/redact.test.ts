import { describe, expect, it } from "vitest";
import { redact } from "./redact";

describe("redact", () => {
  it("removes emails", () => {
    const out = redact("Reach me at rahim.uddin+jobs@mail.example.com today", "Someone Else");
    expect(out).toContain("[email]");
    expect(out).not.toContain("@");
  });

  it("removes phone numbers in common Bangladeshi formats", () => {
    const out = redact("Call +880 1712-345678 or 01712345678 or (02) 9876 5432", "Someone Else");
    expect(out).not.toMatch(/\d{4}/);
    expect(out.match(/\[phone\]/g)).toHaveLength(3);
  });

  it("keeps year ranges and ISO dates, which are work history", () => {
    const text = "Acme Ltd, 2019 - 2021\nBuilt reports 2020-03-15";
    expect(redact(text, "Someone Else")).toBe(text);
  });

  it("removes links including LinkedIn", () => {
    const out = redact(
      "https://github.com/rahim www.rahim.dev linkedin.com/in/rahim and bd.linkedin.com/in/x",
      "Someone Else",
    );
    expect(out).not.toMatch(/github|rahim\.dev|linkedin/i);
    expect(out).toContain("[link]");
  });

  it.each([
    "Date of Birth: 4 May 1990",
    "DOB 04/05/1990",
    "Age: 33",
    "Gender: Female",
    "Marital status: Single",
    "Religion: Islam",
    "Nationality: Bangladeshi",
    "Father's name: Karim",
    "Mother: Salma",
    "Photo attached",
    "Sex - male",
  ])("removes the protected-term line %s", (line) => {
    const out = redact(`Skills: TypeScript\n${line}\nExperience: 5 years`, "Someone Else");
    expect(out).toBe("Skills: TypeScript\n[removed]\nExperience: 5 years");
  });

  it("does not remove lines that merely contain a protected word inside another word", () => {
    const text = "Managed the engineering team and the message queue";
    expect(redact(text, "Someone Else")).toBe(text);
  });

  it("removes every name part longer than 2 characters, any case", () => {
    const out = redact("RAHIM Uddin Chowdhury worked at Acme. rahim led it. Md. Uddin", "Md. Rahim Uddin Chowdhury");
    expect(out).not.toMatch(/rahim|uddin|chowdhury/i);
    expect(out).toContain("[name]");
    // "Md" has 2 letters and is kept.
    expect(out).toContain("Md.");
  });

  it("does not eat name parts inside longer words", () => {
    expect(redact("Annual reports by Ann", "Ann Lee")).toBe("Annual reports by [name]");
  });

  it("is safe with regex characters and an empty name", () => {
    expect(redact("a (b) c", "(b) [x]")).toBe("a (b) c");
    expect(redact("plain text", "")).toBe("plain text");
  });
});
