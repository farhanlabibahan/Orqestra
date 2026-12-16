import { describe, expect, it } from "vitest";
import { commonCompanyDomain, domainFromWebsite, suggestCompanyEmail } from "./company-email";

describe("company email suggestions (#27)", () => {
  it("reads the domain from the website", () => {
    expect(domainFromWebsite("https://www.brightwave.example/about")).toBe("brightwave.example");
    expect(domainFromWebsite("doritos.com")).toBe("doritos.com");
    expect(domainFromWebsite("gmail.com")).toBeNull();
    expect(domainFromWebsite("")).toBeNull();
  });
  it("falls back to the most common company domain", () => {
    expect(commonCompanyDomain(["a@gmail.com", "b@co.example", "c@co.example", "d@other.example"])).toBe("co.example");
    expect(commonCompanyDomain(["a@gmail.com"])).toBeNull();
  });
  it("builds first.last and avoids taken addresses", () => {
    expect(suggestCompanyEmail("Nadia  Rahman", "co.example")).toBe("nadia.rahman@co.example");
    expect(suggestCompanyEmail("José Álvarez-Ruiz", "co.example")).toBe("jose.alvarez-ruiz@co.example");
    expect(suggestCompanyEmail("Nadia Rahman", "co.example", new Set(["nadia.rahman@co.example"]))).toBe("nadia.rahman2@co.example");
    expect(suggestCompanyEmail("Nadia", null)).toBe("");
  });
});
