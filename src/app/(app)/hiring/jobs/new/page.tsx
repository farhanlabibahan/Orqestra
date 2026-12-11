import { redirect } from "next/navigation";
import { connection } from "next/server";
import { JobForm } from "@/components/hiring/JobForm";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { auth } from "@/server/auth";

export const instant = false;

export default async function Page() {
  await connection();
  const session = await auth();
  const role = session?.user?.role;
  if (role !== "RECRUITER" && role !== "ADMIN" && role !== "OWNER") redirect("/hiring");
  return (
    <div>
      <PageHeader title="New job" />
      <Card>
        <JobForm />
      </Card>
    </div>
  );
}
