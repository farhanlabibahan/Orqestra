// Issue #21: employee CSV export and import.
import { beforeEach, describe, expect, it, vi } from "vitest";

const s = vi.hoisted(() => ({
  findMany: vi.fn(), findUser: vi.fn(), depts: vi.fn(), org: vi.fn(), emit: vi.fn(), role: vi.fn(),
  createEmployee: vi.fn(), createDepartment: vi.fn(),
}));
vi.mock("@/server/db", () => ({ db: {
  employee: { findMany: s.findMany }, user: { findUnique: s.findUser },
  department: { findMany: s.depts }, organisation: { findFirst: s.org },
} }));
vi.mock("@/server/events", () => ({ emit: s.emit }));
vi.mock("@/server/guard", () => ({ requireRole: s.role }));
vi.mock("@/server/hr/employees", () => ({ createEmployee: s.createEmployee, EmployeeError: class EmployeeError extends Error {} }));
vi.mock("@/server/hr/departments", () => ({ createDepartment: s.createDepartment, DepartmentError: class DepartmentError extends Error {} }));

import { parseCsv } from "@/lib/csv";
import { EmployeeError } from "@/server/hr/employees";
import { exportEmployeesCsv, importEmployeesCsv } from "./transfer";

beforeEach(() => {
  vi.clearAllMocks();
  s.role.mockResolvedValue({ id: "owner", role: "SUPER_ADMIN" });
  s.org.mockResolvedValue({ id: "org1" });
  s.depts.mockResolvedValue([{ id: "d-eng", name: "Engineering" }]);
  s.findUser.mockImplementation(async ({ where }: { where: { email: string } }) => (where.email === "taken@co.example" ? { id: "u" } : null));
  s.createEmployee.mockResolvedValue({ id: "e1", emailed: false, link: "http://x/set-password?token=t" });
  s.createDepartment.mockImplementation(async (name: string) => ({ id: `d-${name}`, name }));
});

describe("exportEmployeesCsv", () => {
  it("writes one row per person and records the export", async () => {
    s.findMany.mockResolvedValue([{
      title: "Engineer", startDate: new Date("2025-02-03T00:00:00Z"), status: "ACTIVE",
      user: { name: "Rafiq Hasan", email: "rafiq@co.example", role: "EMPLOYEE", active: true, onboardingPending: false },
      department: { name: "Engineering" }, manager: { user: { email: "tanvir@co.example" } },
    }]);
    const { csv, rows } = await exportEmployeesCsv();
    expect(rows).toBe(1);
    expect(parseCsv(csv)).toEqual([
      ["name", "email", "title", "department", "manager_email", "role", "start_date", "status"],
      ["Rafiq Hasan", "rafiq@co.example", "Engineer", "Engineering", "tanvir@co.example", "EMPLOYEE", "2025-02-03", "ACTIVE"],
    ]);
    expect(s.role).toHaveBeenCalledWith("SUPER_ADMIN");
    expect(s.emit).toHaveBeenCalledWith("owner", "data.exported", "Organisation", "org1", { kind: "employees.csv", rows: 1 });
  });
});

describe("importEmployeesCsv", () => {
  const csv = [
    "name,email,title,department,role,start_date,onboarding_email",
    "Nadia Rahman,Nadia@co.example,Designer,engineering,hr admin,2027-01-05,nadia@home.example",
    "Old Hand,taken@co.example,Lead,,,2027-01-05,",
    "New Dept,new@co.example,Analyst,Finance,,2027-01-05,",
  ].join("\n");

  it("creates new people, skips existing ones and reports unknown departments", async () => {
    const r = await importEmployeesCsv(csv, { createDepartments: false });
    expect(r.map((x) => [x.line, x.status])).toEqual([[2, "created"], [3, "skipped"], [4, "failed"]]);
    expect(r[0].link).toContain("set-password");
    expect(r[2].message).toBe('No department called "Finance".');
    expect(s.createEmployee).toHaveBeenCalledWith(expect.objectContaining({
      email: "nadia@co.example", role: "ADMIN", departmentId: "d-eng", onboardingEmail: "nadia@home.example",
    }));
  });

  it("can create missing departments, and keeps going after a failed row", async () => {
    s.createEmployee.mockRejectedValueOnce(new EmployeeError("Enter a job title"));
    const r = await importEmployeesCsv(csv, { createDepartments: true });
    expect(r.map((x) => x.status)).toEqual(["failed", "skipped", "created"]);
    expect(s.createDepartment).toHaveBeenCalledWith("Finance");
    expect(s.createEmployee).toHaveBeenLastCalledWith(expect.objectContaining({ email: "new@co.example", onboardingEmail: "new@co.example", departmentId: "d-Finance" }));
  });

  it("refuses files without the needed columns or rows", async () => {
    await expect(importEmployeesCsv("name,email\nA,a@b.c", { createDepartments: false })).rejects.toThrow("missing: title, start_date");
    await expect(importEmployeesCsv("name,email,title,start_date", { createDepartments: false })).rejects.toThrow("no rows");
  });
});
