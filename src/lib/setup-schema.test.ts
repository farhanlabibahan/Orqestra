import { describe, expect, it } from "vitest";
import { SetupSchema, sniffLogo } from "@/lib/setup-schema";

const good = {
  name: "Dream Property",
  legalName: "",
  industry: "Services",
  sizeBand: "11-50",
  address: "",
  phone: "",
  website: "",
  workStart: "09:30",
  ownerName: "Farhan Labib",
  ownerEmail: "Owner@Example.com",
  password: "correct horse battery",
  confirmPassword: "correct horse battery",
};

describe("SetupSchema", () => {
  it("accepts a complete company and treats blank optional fields as absent", () => {
    const r = SetupSchema.safeParse(good);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.ownerEmail).toBe("owner@example.com");
      expect(r.data.legalName).toBeUndefined();
      expect(r.data.website).toBeUndefined();
    }
  });

  it("requires a company name", () => {
    const r = SetupSchema.safeParse({ ...good, name: " " });
    expect(r.success).toBe(false);
  });

  it("requires a password of at least 12 characters", () => {
    const r = SetupSchema.safeParse({ ...good, password: "short", confirmPassword: "short" });
    expect(r.success).toBe(false);
  });

  it("refuses mismatched passwords", () => {
    const r = SetupSchema.safeParse({ ...good, confirmPassword: "something else entirely" });
    expect(r.success).toBe(false);
  });

  it("refuses a website without a full address", () => {
    const r = SetupSchema.safeParse({ ...good, website: "dreamproperty" });
    expect(r.success).toBe(false);
  });

  it("refuses an industry outside the list", () => {
    const r = SetupSchema.safeParse({ ...good, industry: "Garment factory" });
    expect(r.success).toBe(false);
  });
});

describe("sniffLogo", () => {
  it("recognises PNG, JPEG and WebP from their first bytes", () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    expect(sniffLogo(png)).toBe("png");
    expect(sniffLogo(jpg)).toBe("jpg");
    expect(sniffLogo(webp)).toBe("webp");
  });

  it("rejects an SVG or a script renamed to .png", () => {
    expect(sniffLogo(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(sniffLogo(new TextEncoder().encode("<script>alert(1)</script>"))).toBeNull();
  });
});

describe("SetupSchema second admin (FR-M1-02)", () => {
  it("is optional: blank admin fields are treated as absent", () => {
    const r = SetupSchema.safeParse({ ...good, adminName: "", adminEmail: "" });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.adminEmail).toBeUndefined();
  });

  it("accepts a name and email together and lowercases the email", () => {
    const r = SetupSchema.safeParse({ ...good, adminName: "Raima Hridika", adminEmail: "Raima@Example.com" });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.adminEmail).toBe("raima@example.com");
  });

  it("needs both or neither", () => {
    const onlyEmail = SetupSchema.safeParse({ ...good, adminEmail: "a@b.co" });
    const onlyName = SetupSchema.safeParse({ ...good, adminName: "Raima Hridika" });
    expect(onlyEmail.success).toBe(false);
    expect(onlyName.success).toBe(false);
  });

  it("refuses the owner's own email", () => {
    const r = SetupSchema.safeParse({ ...good, adminName: "Someone", adminEmail: "owner@example.com" });
    expect(r.success).toBe(false);
  });
});
