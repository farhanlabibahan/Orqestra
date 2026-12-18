import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ update: vi.fn(), first: vi.fn(), emit: vi.fn() }));
vi.mock("@/server/guard", () => ({ requireRole: async () => ({ id: "owner", role: "SUPER_ADMIN" }) }));
vi.mock("@/server/db", () => ({ db: { organisation: { findFirst: m.first, update: m.update } } }));
vi.mock("@/server/events", () => ({ emit: m.emit }));

import { CompanyProfileSchema, updateCompanyProfile } from "./profile";

beforeEach(() => { vi.resetAllMocks(); });

describe("company profile", () => {
  const input = { name: "Doritos", legalName: "", website: "", country: "bd", emailDomain: " Doritos.COM ", industry: "", sizeBand: "", address: "", phone: "" };

  it("normalises and saves, turning blanks into null", async () => {
    m.first.mockResolvedValue({ id: "org1" });
    await updateCompanyProfile(input);
    expect(m.update).toHaveBeenCalledWith({ where: { id: "org1" }, data: expect.objectContaining({ name: "Doritos", country: "BD", emailDomain: "doritos.com", legalName: null }) });
    expect(m.emit).toHaveBeenCalledWith("owner", "settings.updated", "Organisation", "org1", expect.anything());
  });

  it("refuses bad input with a readable message", async () => {
    expect(CompanyProfileSchema.safeParse({ ...input, emailDomain: "nodots" }).success).toBe(false);
    await expect(updateCompanyProfile({ ...input, name: "x" })).rejects.toThrow(/company name/);
    expect(m.update).not.toHaveBeenCalled();
  });
});
