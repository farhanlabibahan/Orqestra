"use client";
// App sidebar (design.md 6.1 and 7.3). Owner: Person A.
// Expanded 256 px, collapsed 72 px, state saved in localStorage, Cmd/Ctrl+B toggles.
// Compact windows (under 720 px) use a drawer closed by Esc, scrim click or selection.
// Alignment: the logo, every icon and the collapse arrow share one vertical axis
// (centre at 36 px), so nothing jumps sideways when the rail collapses.
import { Bot, BarChart3, Briefcase, CalendarDays, ChevronsLeft, DoorOpen, Inbox, LayoutDashboard, LogOut, Menu, Settings, Clock, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ComponentType } from "react";
import { signOut } from "@/app/session-actions";
import { t } from "@/lib/i18n";
import { canSee, type RoleName } from "@/lib/roles";

type IconType = ComponentType<{ size?: number; strokeWidth?: number; className?: string; "aria-hidden"?: boolean }>;
type Item = { key: string; href: string; section: Parameters<typeof canSee>[0]; icon: IconType };
type Group = { label: string; items: Item[] };

const GROUPS: Group[] = [
  {
    label: "People",
    items: [
      { key: "dashboard", href: "/dashboard", section: "dashboard", icon: LayoutDashboard },
      { key: "employees", href: "/employees", section: "employees", icon: Users },
      { key: "attendance", href: "/attendance", section: "attendance", icon: Clock },
      { key: "leave", href: "/leave", section: "leave", icon: CalendarDays },
      { key: "exit", href: "/exit", section: "exit", icon: DoorOpen },
    ],
  },
  { label: "Hiring", items: [{ key: "hiring", href: "/hiring", section: "hiring", icon: Briefcase }] },
  {
    label: "Automation",
    items: [
      { key: "agents", href: "/agents", section: "agents", icon: Bot },
      { key: "inbox", href: "/inbox", section: "inbox", icon: Inbox },
    ],
  },
  {
    label: "Admin",
    items: [
      { key: "reports", href: "/reports", section: "reports", icon: BarChart3 },
      { key: "settings", href: "/settings", section: "settings", icon: Settings },
    ],
  },
];

const STORAGE_KEY = "orqestra.sidebar.collapsed";
const storeListeners = new Set<() => void>();

// The saved state lives in localStorage and is read through useSyncExternalStore,
// so the server render (always expanded) and the first client render match.
function subscribeCollapsed(onChange: () => void) {
  storeListeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    storeListeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}
const readCollapsed = () => localStorage.getItem(STORAGE_KEY) === "1";
const readCollapsedOnServer = () => false;
function writeCollapsed(value: boolean) {
  localStorage.setItem(STORAGE_KEY, value ? "1" : "0");
  storeListeners.forEach((l) => l());
}

export function Sidebar({ role, brand }: { role?: RoleName; brand: { name: string; logoUrl?: string } }) {
  const pathname = usePathname();
  const storedCollapsed = useSyncExternalStore(subscribeCollapsed, readCollapsed, readCollapsedOnServer);
  const toggle = () => writeCollapsed(!readCollapsed());
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        writeCollapsed(!readCollapsed());
      }
      if (e.key === "Escape") setDrawerOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const visibleGroups = GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => role === undefined || canSee(i.section, role)),
  })).filter((g) => g.items.length > 0);

  // The drawer is always full width; only the docked rail can be collapsed.
  const render = (collapsed: boolean, docked: boolean) => (
    <nav aria-label="Main" className="flex h-full flex-col">
      {/* Room for the window controls on macOS (overlay title bar). */}
      <div className="h-11 shrink-0" aria-hidden />

      <div className="flex shrink-0 items-center gap-2.5 px-[20px] pb-6">
        {brand.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={brand.logoUrl} alt="" className="size-[32px] shrink-0 rounded-full object-cover" />
        ) : (
          <span aria-hidden className="inline-flex size-[32px] shrink-0 items-center justify-center rounded-full bg-brand text-[14px] font-semibold text-on-action">
            {brand.name.charAt(0).toUpperCase()}
          </span>
        )}
        <span
          className={`truncate text-[15px] font-semibold text-ink transition-opacity duration-base ease-standard ${collapsed ? "pointer-events-none opacity-0" : "opacity-100"}`}
          title={brand.name}
          aria-hidden={collapsed}
        >
          {brand.name}
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-[12px] pb-4">
        {visibleGroups.map((group, gi) => (
          <div key={group.label} className={gi === 0 ? "" : "mt-7"}>
            {collapsed ? (
              gi === 0 ? null : <div className="mx-[14px] mb-3 -mt-3.5 h-px bg-line" aria-hidden />
            ) : (
              <p className="px-[14px] pb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">{group.label}</p>
            )}
            <ul className="flex flex-col gap-1">
              {group.items.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                const label = t(`nav.${item.key}`);
                return (
                  <li key={item.key}>
                    <Link
                      href={item.href}
                      onClick={() => setDrawerOpen(false)}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? label : undefined}
                      className={`flex h-10 items-center gap-[16px] rounded-[10px] px-[14px] text-[14.5px] transition-[background-color,color,box-shadow] duration-fast ease-standard ${
                        active
                          ? "bg-surface font-medium text-ink shadow-[0_1px_2px_rgba(43,31,23,0.10),0_0_0_1px_var(--color-line)]"
                          : "text-ink/75 hover:bg-ink/[0.04] hover:text-ink"
                      }`}
                    >
                      <Icon size={20} strokeWidth={1.75} aria-hidden className={`shrink-0 ${active ? "text-brand" : ""}`} />
                      <span className={`truncate whitespace-nowrap transition-opacity duration-base ease-standard ${collapsed ? "sr-only opacity-0" : "opacity-100"}`}>
                        {label}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      <div className="flex shrink-0 flex-col gap-1 border-t border-line p-[12px]">
        {/* Always visible: signs out (and leaves the demo company, if that is where you are). */}
        <form action={signOut}>
          <button
            type="submit"
            title="Log out"
            className="flex h-10 w-full items-center gap-[16px] rounded-[10px] px-[14px] text-[14.5px] text-ink/75 transition-colors duration-fast ease-standard hover:bg-danger/10 hover:text-danger"
          >
            <LogOut size={20} strokeWidth={1.75} aria-hidden className="shrink-0" />
            <span className={`whitespace-nowrap transition-opacity duration-base ease-standard ${collapsed ? "sr-only opacity-0" : "opacity-100"}`}>Log out</span>
          </button>
        </form>
        {docked ? (
          <button
            type="button"
            onClick={toggle}
            aria-expanded={!collapsed}
            aria-label={collapsed ? t("sidebar.expand") : t("sidebar.collapse")}
            title={collapsed ? t("sidebar.expand") : t("sidebar.collapse")}
            className="flex h-10 w-full items-center gap-[16px] rounded-[10px] px-[14px] text-[14px] text-muted transition-colors duration-fast ease-standard hover:bg-ink/[0.04] hover:text-ink"
          >
            <ChevronsLeft
              size={20}
              strokeWidth={1.75}
              aria-hidden
              className={`shrink-0 transition-transform duration-slow ease-out-soft motion-reduce:transition-none ${collapsed ? "rotate-180" : ""}`}
            />
            <span className={`whitespace-nowrap transition-opacity duration-base ease-standard ${collapsed ? "sr-only opacity-0" : "opacity-100"}`}>Collapse</span>
          </button>
        ) : null}
      </div>
    </nav>
  );

  return (
    <>
      {/* Compact windows: a drawer over a scrim (design.md 6.1). */}
      <button
        type="button"
        aria-label={t("sidebar.menu")}
        onClick={() => setDrawerOpen(true)}
        className="fixed left-3 top-9 z-30 inline-flex size-10 items-center justify-center rounded-icon bg-surface text-ink shadow-float md:hidden"
      >
        <Menu size={20} aria-hidden />
      </button>
      {drawerOpen ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button type="button" aria-label={t("sidebar.close")} className="absolute inset-0 bg-ink/30" onClick={() => setDrawerOpen(false)} />
          <aside className="pop relative h-full w-[256px] bg-rail shadow-float">{render(false, false)}</aside>
        </div>
      ) : null}

      {/* Medium and wider windows. */}
      <aside
        data-collapsed={storedCollapsed}
        className={`hidden shrink-0 border-r border-line bg-rail transition-[width] duration-slow ease-out-soft md:block ${storedCollapsed ? "w-[72px]" : "w-[256px]"}`}
      >
        {render(storedCollapsed, true)}
      </aside>
    </>
  );
}
