import { redirect } from "next/navigation";
import { connection } from "next/server";
import { JobForm } from "@/components/hiring/JobForm";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { listManagedDepartments } from "@/server/hr/departments";
import { getSignedInUser } from "@/server/current-user";

export const instant = false;

export default async function Page() {
  await connection();
  const user = await getSignedInUser();
  const role = user?.role;
  if (role !== "ADMIN" && role !== "SUPER_ADMIN") redirect("/hiring");
  return (
    <div>
      <PageHeader title="New job" />
      <Card>
        <JobForm departments={await listManagedDepartments()} />
      </Card>
    </div>
  );
}
