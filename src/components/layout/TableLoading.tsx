"use client";
// The same table frame as the real page (the same Card, the same corners, the same title and column names), shown the
// moment a menu item is clicked. Only the rows are missing, and where they will be the loading dots glide.
import { usePathname } from "next/navigation";
import { useT } from "@/components/i18n/I18nProvider";
import { navKeyFor } from "@/components/layout/Sidebar";
import { Card } from "@/components/ui/Card";
import { DotsLoader } from "@/components/ui/DotsLoader";

export function TableLoading({ columns, before, label, flush = false, tableClass = "text-[15px]", headClass = "text-[13px] text-muted", above, gap = "gap-6" }: { columns: { name: string; className?: string }[]; before?: React.ReactNode; label: string; flush?: boolean; tableClass?: string; headClass?: string; above?: React.ReactNode; gap?: string }) {
  const t = useT();
  const key = navKeyFor(usePathname());
  return (
    <div className={`flex flex-col ${gap}`}>
      <header className="mb-5 min-w-0"><h1 className="text-[clamp(26px,3vw,34px)] leading-tight text-ink">{key ? t(`nav.${key}`) : label}</h1></header>
      {above}
      <Card className={flush ? "p-0" : ""}>
        <div role="status" aria-busy="true" aria-label={`Loading ${label}`}>
          {before}
          <div className="overflow-x-auto">
            <table className={`w-full text-left ${tableClass}`}>
              <thead className={headClass}><tr className={flush ? "border-b border-line" : ""}>{columns.map((c) => <th key={c.name} className={c.className ?? "pb-2 pr-5 font-medium"}>{c.name}</th>)}</tr></thead>
            </table>
          </div>
          <div className="grid place-items-center py-14"><DotsLoader /></div>
        </div>
      </Card>
    </div>
  );
}
