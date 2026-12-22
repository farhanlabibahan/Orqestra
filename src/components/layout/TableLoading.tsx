"use client";
// The same table frame as the real page (same title, same column names), shown the moment a menu item is clicked.
// Only the rows are missing, and where they will be the orbit animation plays.
import { usePathname } from "next/navigation";
import { useT } from "@/components/i18n/I18nProvider";
import { navKeyFor } from "@/components/layout/Sidebar";
import { OrbitLoader } from "@/components/ui/OrbitLoader";

export function TableLoading({ columns, before, label, wrap = true }: { columns: { name: string; className?: string }[]; before?: React.ReactNode; label: string; wrap?: boolean }) {
  const t = useT();
  const key = navKeyFor(usePathname());
  const table = (
    <div role="status" aria-busy="true" aria-label={`Loading ${label}`}>
      {before}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[15px]">
          <thead className="text-[13px] text-muted"><tr>{columns.map((c) => <th key={c.name} className={c.className ?? "pb-2 pr-5 font-medium"}>{c.name}</th>)}</tr></thead>
        </table>
      </div>
      <div className="route-bar" aria-hidden />
      <div className="grid place-items-center py-14"><OrbitLoader /></div>
    </div>
  );
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-[clamp(26px,3vw,34px)] leading-tight text-ink">{key ? t(`nav.${key}`) : label}</h1>
      {wrap ? <section className="border border-line bg-surface p-6">{table}</section> : table}
    </div>
  );
}
