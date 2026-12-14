import { ChevronDown } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { DepartmentForm } from "./department-form";

type DepartmentRow = { id: string; name: string; _count: { employees: number } };

export function DepartmentsScreen({ departments }: { departments: DepartmentRow[] }) {
  return (
    <>
      <PageHeader title="Departments" />
      <div className="flex flex-col gap-6">
        <Card>
          <h2 className="mb-4 font-semibold text-ink">Add a department</h2>
          <DepartmentForm />
        </Card>
        <Card>
          <h2 className="mb-2 font-semibold text-ink">Department list</h2>
          {departments.length === 0 ? (
            <p className="text-muted">No departments yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {departments.map((department) => (
                <li key={department.id}>
                  <details className="group">
                    <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-control py-3 hover:bg-tint/60 [&::-webkit-details-marker]:hidden">
                      <span className="min-w-0 flex-1 break-words text-ink">{department.name}</span>
                      <span className="text-[13px] text-muted tabular-nums">
                        {department._count.employees} {department._count.employees === 1 ? "employee" : "employees"}
                      </span>
                      <span className="inline-flex items-center gap-1 text-brand-strong">
                        Edit <ChevronDown size={16} aria-hidden className="group-open:rotate-180" />
                      </span>
                    </summary>
                    <div className="pb-4 pt-1">
                      <DepartmentForm department={department} />
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
