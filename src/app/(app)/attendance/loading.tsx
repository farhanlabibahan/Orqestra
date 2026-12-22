import { TableLoading } from "@/components/layout/TableLoading";

const field = "inline-flex h-9 items-center rounded-control border border-line bg-surface px-3 text-[13px]";

// The same Today row, filters, totals and column names as the real Team attendance page; only the numbers and rows are still on their way.
export default function Loading() {
  return (
    <TableLoading label="team attendance" tableClass="text-sm" headClass=""
      before={<>
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-center gap-2"><span className="text-[17px] font-semibold text-ink">Today</span><span className={`${field} w-[130px] text-muted`}>dd / mm / yyyy</span><span className={`${field} text-ink`}>Show</span></div>
        </div>
        <div className="mb-4 flex flex-wrap gap-3"><span className={`${field} h-10 w-[240px] text-muted`}>Search name or email</span><span className={`${field} h-10 text-ink`}>All departments</span><span className={`${field} h-10 text-ink`}>All statuses</span></div>
        <dl className="mb-6 grid grid-cols-2 gap-4 border-y border-line py-4 sm:grid-cols-3 lg:grid-cols-6">
          {["Employees", "Present", "Late", "Absent", "On leave", "Recorded hours"].map((l) => <div key={l}><dt className="text-sm text-muted">{l}</dt><dd className="text-[26px] font-bold leading-tight text-line">–</dd></div>)}
        </dl>
      </>}
      columns={["Employee", "Department", "Check in", "Check out", "Hours", "Status"].map((name) => ({ name, className: "whitespace-nowrap pb-3 pr-5 font-semibold" }))} />
  );
}
