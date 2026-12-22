import { describe, expect, it } from "vitest";
import { audienceAccount, audienceLoginUrl } from "./audience-policy";

describe("public audience", () => {
  it("lists only real visitors who have signed in, not registrations or anonymised records", () => {
    expect(audienceAccount({ email: "a@example.com", lastSignedInAt: new Date() })).toBe(true);
    expect(audienceAccount({ email: "b@example.com", lastSignedInAt: null })).toBe(false);
    expect(audienceAccount({ email: "removed@anonymised.invalid", lastSignedInAt: new Date() })).toBe(false);
  });

  it("links to the public sign-in entrance, never a staff login", () => {
    expect(audienceLoginUrl("https://company.example")).toBe("https://company.example/jobs/sign-in");
    expect(audienceLoginUrl("https://company.example/")).toBe("https://company.example/jobs/sign-in");
  });
});