import { connection } from "next/server";
import { NoAccess } from "@/components/ui/NoAccess";
import { allowed } from "@/server/page-access";
import { EmployeeForm } from "@/components/employees/EmployeeForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { assignableRoles } from "@/lib/roles";
import { auth } from "@/server/auth";
import { listDepartments, listEmployees } from "@/server/hr/employees";

export const instant = false;

export default async function NewEmployeePage() {
  await connection();
  if (!(await allowed("employees.manage"))) return <NoAccess />;
  const session = await auth();
  const [departments, people] = await Promise.all([listDepartments(), listEmployees()]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Add employee" />
      <EmployeeForm
        departments={departments.map((d) => ({ id: d.id, label: d.name }))}
        managers={people.map((p) => ({ id: p.id, label: p.name }))}
        roles={assignableRoles(session?.user.role as never)}
      />
    </div>
  );
}
