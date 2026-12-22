import { TableLoading } from "@/components/layout/TableLoading";

export default function Loading() {
  return (
    <TableLoading label="employees"
      before={<div className="mb-4 flex flex-wrap gap-3"><span className="inline-flex h-11 w-full max-w-[360px] items-center rounded-control border border-line bg-surface px-3 text-[15px] text-muted">Search by name, title or email</span><span className="inline-flex h-11 items-center rounded-control border border-line bg-surface px-3 text-[15px] text-ink">All departments</span><span className="inline-flex h-11 items-center rounded-control border border-line px-4 text-[15px] text-ink">Filter</span></div>}
      columns={[{ name: "Name", className: "pb-2 font-medium" }, { name: "Title", className: "pb-2 font-medium" }, { name: "Department", className: "hidden pb-2 font-medium md:table-cell" }, { name: "Manager", className: "hidden pb-2 font-medium lg:table-cell" }, { name: "Status", className: "pb-2 font-medium" }]} />
  );
}
