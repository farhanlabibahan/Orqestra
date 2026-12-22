import { TableLoading } from "@/components/layout/TableLoading";

export default function Loading() {
  return (
    <TableLoading label="team attendance"
      before={<div className="mb-4 flex flex-wrap items-center gap-2"><span className="text-[17px] font-semibold text-ink">Today</span><span className="inline-flex h-9 w-40 items-center border border-line bg-surface px-2 text-[13px] text-muted">dd / mm / yyyy</span><span className="inline-flex h-9 items-center border border-line px-3 text-[13px] text-ink">Show</span></div>}
      columns={["Employee", "Department", "Check in", "Check out", "Hours", "Status"].map((name) => ({ name, className: "whitespace-nowrap pb-3 pr-5 font-semibold" }))} />
  );
}
