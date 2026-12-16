// Issue #18: employee photos are checked, stored per workspace, listed with a version, and removable.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const stubs = vi.hoisted(() => ({ find: vi.fn(), emit: vi.fn(), requireRole: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/server/db", () => ({ db: { employee: { findUnique: stubs.find } } }));
vi.mock("@/server/events", () => ({ emit: stubs.emit }));
vi.mock("@/server/guard", () => ({ requireRole: stubs.requireRole }));
vi.mock("@/server/workspace", () => ({ getWorkspace: () => "real" }));

import { employeePhotoUrls, PhotoError, readEmployeePhoto, removeEmployeePhoto, saveEmployeePhoto } from "./photos";

const ID = "cmxq97v10000iqo7dubi7y8l3";
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
let dir = "";

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "orq-photos-"));
  vi.stubEnv("STORAGE_DIR", dir);
  stubs.requireRole.mockResolvedValue({ id: "admin1", role: "ADMIN", locale: "en" });
  stubs.find.mockImplementation(({ where }: { where: { id: string } }) => (where.id === ID ? { id: ID } : null));
  stubs.emit.mockReset();
});
afterEach(() => { vi.unstubAllEnvs(); rmSync(dir, { recursive: true, force: true }); });

describe("employee photos", () => {
  it("saves, lists, replaces and removes a photo", async () => {
    await saveEmployeePhoto(ID, PNG);
    expect((await readEmployeePhoto(ID))?.type).toBe("image/png");
    expect((await employeePhotoUrls()).get(ID)).toMatch(new RegExp(`^/api/employees/${ID}/photo\\?v=\\d+$`));
    await saveEmployeePhoto(ID, JPG);
    expect((await readEmployeePhoto(ID))?.type).toBe("image/jpeg");
    expect((await employeePhotoUrls()).size).toBe(1);
    await removeEmployeePhoto(ID);
    expect(await readEmployeePhoto(ID)).toBeNull();
    expect(stubs.emit).toHaveBeenCalledWith("admin1", "employee.updated", "Employee", ID, expect.objectContaining({ fields: ["photo"] }));
  });

  it("refuses unknown people, odd ids, non-images and large files", async () => {
    await expect(saveEmployeePhoto("cmxq97v10000iqo7dubi7y8l4", PNG)).rejects.toBeInstanceOf(PhotoError);
    await expect(saveEmployeePhoto("../../etc/passwd", PNG)).rejects.toBeInstanceOf(PhotoError);
    await expect(saveEmployeePhoto(ID, new TextEncoder().encode("<svg/>"))).rejects.toThrow("PNG, JPEG or WebP");
    const big = new Uint8Array(600 * 1024); big.set(PNG);
    await expect(saveEmployeePhoto(ID, big)).rejects.toThrow("too large");
    expect(await readEmployeePhoto("../x")).toBeNull();
  });

  it("needs an admin role", async () => {
    stubs.requireRole.mockRejectedValue(new Error("role"));
    await expect(saveEmployeePhoto(ID, PNG)).rejects.toThrow("role");
    expect(await readEmployeePhoto(ID)).toBeNull();
  });
});
