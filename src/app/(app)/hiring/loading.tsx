import { TableLoading } from "@/components/layout/TableLoading";

export default function Loading() {
  return (
    <TableLoading label="hiring" flush gap="gap-0"
      above={<div className="mb-4 flex flex-wrap items-center justify-end gap-4"><span className="text-[15px] text-brand-strong underline underline-offset-4">Open the pipeline</span><span className="inline-flex h-10 items-center gap-2 rounded-control bg-action px-4 text-[15px] font-medium text-on-action">+ New job</span></div>}
      columns={[{ name: "Job", className: "px-6 py-3 font-medium" }, { name: "Status", className: "px-3 py-3 font-medium" }, { name: "Website", className: "px-3 py-3 font-medium" }, { name: "Work mode", className: "px-3 py-3 font-medium" }, { name: "Applications", className: "px-3 py-3 text-right font-medium" }, { name: "Created", className: "px-6 py-3 text-right font-medium" }]} />
  );
}
