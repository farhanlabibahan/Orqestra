import { connection } from "next/server";
import { NoAccess } from "@/components/ui/NoAccess";
import { canSee } from "@/lib/roles";
import { getSignedInUser } from "@/server/current-user";
import { listManagedDepartments } from "@/server/hr/departments";
import { allowed } from "@/server/page-access";
import { DepartmentsScreen } from "./screen";

export const instant = false;

export default async function DepartmentsPage({ searchParams }: { searchParams?: Promise<{ merge?: string }> } = {}) {
  await connection();
  const user = await getSignedInUser();
  if (!canSee("employees", user?.role) || !(await allowed("employees.manage"))) return <NoAccess />;

  const { merge } = (await searchParams) ?? {};
  return <DepartmentsScreen departments={await listManagedDepartments(true)} canMerge={user?.role === "SUPER_ADMIN"} mergeSource={typeof merge === "string" ? merge : undefined} />;
}
