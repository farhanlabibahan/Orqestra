import { Pencil } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { DepartmentForm } from "./department-form";
import { MergeDepartmentsForm } from "./merge-form";

type DepartmentRow = { id: string; name: string; mergedIntoId?: string | null; mergedInto?: { id: string; name: string } | null; _count: { employees: number } };

export function DepartmentsScreen({ departments, canMerge = false }: { departments: DepartmentRow[]; canMerge?: boolean }) {
  const active = departments.filter((department) => !department.mergedIntoId);
  const merged = departments.filter((department) => department.mergedIntoId);
  return <div className="space-y-7">
    <PageHeader title="Departments" />
    <section aria-label="Add department" className="border-b border-line pb-6">
      <h2 className="mb-3 text-lg font-semibold">Add a department</h2>
      <DepartmentForm />
    </section>
    <section aria-label="Department list">
      <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-semibold">Departments</h2><span className="text-sm text-muted">{active.length} active</span></div>
      <ul className="divide-y divide-line border-y border-line">
        {active.map((department) => <li key={department.id} className="flex flex-wrap items-start gap-3 py-4">
          <div className="min-w-0 flex-1"><p className="break-words text-base text-ink">{department.name}</p><p className="text-sm text-muted">{department._count.employees} {department._count.employees === 1 ? "employee" : "employees"}</p></div>
          <details className="group ml-auto shrink-0 open:w-full sm:open:w-auto sm:open:min-w-[380px]">
            <summary aria-label={`Rename ${department.name}`} className="ml-auto flex min-h-9 w-fit cursor-pointer list-none items-center gap-2 px-2 text-sm text-brand-strong hover:bg-tint focus-visible:outline-brand [&::-webkit-details-marker]:hidden"><Pencil size={14} strokeWidth={1.6} aria-hidden />Rename</summary>
            <div className="mt-3 border-l border-line pl-4"><DepartmentForm department={department} /></div>
          </details>
        </li>)}
      </ul>
      {!active.length && <p className="py-4 text-muted">No departments yet.</p>}
    </section>
    {canMerge ? <section aria-label="Department mergers" className="border-t border-line pt-6">
      <h2 className="mb-3 text-lg font-semibold">Merge departments</h2>
      <MergeDepartmentsForm departments={active} />
    </section> : null}
    {merged.length ? <section aria-label="Merged departments" className="border-t border-line pt-5"><h2 className="mb-3 text-lg font-semibold">Merger history</h2><ul className="divide-y divide-line">{merged.map((department) => <li key={department.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm"><span>{department.name}</span><span className="text-muted">Merged into {department.mergedInto?.name ?? "another department"}</span></li>)}</ul></section> : null}
  </div>;
}
