import { TableLoading } from "@/components/layout/TableLoading";

export default function Loading() {
  return (
    <TableLoading label="hiring"
      columns={[{ name: "Job", className: "px-1 py-3 font-medium" }, { name: "Status", className: "px-3 py-3 font-medium" }, { name: "Website", className: "px-3 py-3 font-medium" }, { name: "Work mode", className: "px-3 py-3 font-medium" }, { name: "Applications", className: "px-3 py-3 text-right font-medium" }, { name: "Created", className: "px-1 py-3 text-right font-medium" }]} />
  );
}
