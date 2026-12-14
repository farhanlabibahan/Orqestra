"use client";
// App sidebar (design.md 6.1 and 7.3). Owner: Person A.
// Expanded 256 px, collapsed 72 px, state saved in localStorage, Cmd/Ctrl+B toggles.
// Compact windows (under 720 px) use a drawer closed by Esc, scrim click or selection.
// Alignment: the logo, every icon and the collapse arrow share one vertical axis
// (centre at 36 px), so nothing jumps sideways when the rail collapses.
import { Building2, ClipboardList, ScrollText, ShieldCheck, Bot, BarChart3, Briefcase, CalendarDays, ChevronsLeft, DoorOpen, Inbox, LayoutDashboard, LogOut, Menu, Settings, Clock, UserRound, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ComponentType } from "react";
import { signOut } from "@/app/session-actions";
import { useT } from "@/components/i18n/I18nProvider";
import { canSee, type RoleName } from "@/lib/roles";

type IconType = ComponentType<{ size?: number; strokeWidth?: number; className?: string; "aria-hidden"?: boolean }>;
type Item = { key: string; href: string; section: Parameters<typeof canSee>[0]; icon: IconType; exact?: boolean };
type Group = { label: string; items: Item[] };

const GROUPS: Group[] = [
  {
    label: "People",
    items: [
      { key: "dashboard", href: "/dashboard", section: "dashboard", icon: LayoutDashboard },
      { key: "departments", href: "/departments", section: "departments", icon: Building2 },
      { key: "employees", href: "/employees", section: "employees", icon: Users },
      { key: "team_attendance", href: "/attendance", section: "team_attendance", icon: Clock },
      { key: "team_leave", href: "/leave/team", section: "team_leave", icon: CalendarDays },
      { key: "exit", href: "/exit", section: "exit", icon: DoorOpen },
    ],
  },
  { label: "Hiring", items: [{ key: "hiring", href: "/hiring", section: "hiring", icon: Briefcase }] },
  {
    label: "Automation",
    items: [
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
  { label: "Platform", items: [
    { key: "agents", href: "/agents", section: "agents", icon: Bot },
    { key: "audit", href: "/audit", section: "audit", icon: ShieldCheck },
    { key: "logbook", href: "/logbook", section: "logbook", icon: ScrollText },
    { key: "database", href: "/settings/database", section: "audit", icon: Settings },
  ] },
  { label: "Workspace", items: [{ key: "employee_portal", href: "/portal", section: "portal", icon: UserRound }] },
];

const EMPLOYEE_GROUPS: Group[] = [
  {
    label: "Workspace",
    items: [
      { key: "employee_portal", href: "/portal", section: "portal", icon: UserRound, exact: true },
      { key: "attendance", href: "/portal/attendance", section: "attendance", icon: Clock },
      { key: "leave", href: "/portal/leave", section: "leave", icon: CalendarDays },
      { key: "tasks", href: "/portal/tasks", section: "portal", icon: ClipboardList },
      { key: "exit", href: "/exit", section: "exit", icon: DoorOpen },
    ],
  },
];

const MANAGEMENT_GROUP: Group = {
  label: "Management",
  items: [{ key: "management_dashboard", href: "/dashboard", section: "dashboard", icon: LayoutDashboard }],
};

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
  const t = useT();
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

  const inEmployeePortal = role === "EMPLOYEE" || pathname === "/portal" || pathname.startsWith("/portal/");
  const groups = inEmployeePortal
    ? role === "EMPLOYEE" ? EMPLOYEE_GROUPS : [...EMPLOYEE_GROUPS, MANAGEMENT_GROUP]
    : GROUPS;
  const visibleGroups = groups.map((g) => ({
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
          <img src={brand.logoUrl} alt="" className="size-[32px] shrink-0 rounded-full object-cover ring-2 ring-white" />
        ) : (
          <span aria-hidden className="inline-flex size-[32px] shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#17b3cc,var(--color-brand-strong))] text-[14px] font-semibold text-on-action ring-2 ring-white">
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

      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden pb-4">
        {visibleGroups.map((group, gi) => (
          <div key={group.label} className={gi === 0 ? "" : "mt-7"}>
            {collapsed ? (
              gi === 0 ? null : <div className="mx-[26px] mb-3 -mt-3.5 h-px bg-ink/10" aria-hidden />
            ) : (
              <p className="px-[26px] pb-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted/80">{t(`nav.group.${group.label.toLowerCase()}`)}</p>
            )}
            <ul className="flex flex-col gap-1">
              {group.items.map((item) => {
                const active = pathname === item.href || (!item.exact && pathname.startsWith(`${item.href}/`));
                const Icon = item.icon;
                const label = t(`nav.${item.key}`);
                return (
                  <li key={item.key}>
                    <Link
                      href={item.href}
                      onClick={() => setDrawerOpen(false)}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? label : undefined}
                      className={`group relative flex h-11 items-center gap-[16px] pl-[26px] pr-4 text-[14.5px] transition-[background-color,color] duration-fast ease-standard ${
                        active ? "z-10 bg-surface font-medium text-ink" : "text-ink/70 hover:bg-white/70 hover:text-ink"
                      }`}
                    >
                      {active ? (
                        <>
                          <span aria-hidden className="sb-bar absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-brand" />
                          {docked ? (
                            <>
                              <span aria-hidden className="sb-notch sb-notch-top" />
                              <span aria-hidden className="sb-notch sb-notch-bottom" />
                            </>
                          ) : null}
                        </>
                      ) : null}
                      <Icon
                        size={20}
                        strokeWidth={1.75}
                        aria-hidden
                        className={`shrink-0 transition-transform duration-base ease-out-soft ${active ? "text-brand" : "group-hover:translate-x-0.5"}`}
                      />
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

      <div className="flex shrink-0 flex-col gap-1 border-t border-ink/10 py-3">
        {/* Always visible: signs out (and leaves the demo company, if that is where you are). */}
        <form action={signOut}>
          <button
            type="submit"
            title={t("log.out")}
            className="flex h-11 w-full items-center gap-[16px] pl-[26px] pr-4 text-[14.5px] text-ink/70 transition-colors duration-fast ease-standard hover:bg-danger/10 hover:text-danger"
          >
            <LogOut size={20} strokeWidth={1.75} aria-hidden className="shrink-0" />
            <span className={`whitespace-nowrap transition-opacity duration-base ease-standard ${collapsed ? "sr-only opacity-0" : "opacity-100"}`}>{t("log.out")}</span>
          </button>
        </form>
        {docked ? (
          <button
            type="button"
            onClick={toggle}
            aria-expanded={!collapsed}
            aria-label={collapsed ? t("sidebar.expand") : t("sidebar.collapse")}
            title={collapsed ? t("sidebar.expand") : t("sidebar.collapse")}
            className="flex h-11 w-full items-center gap-[16px] pl-[26px] pr-4 text-[14px] text-muted transition-colors duration-fast ease-standard hover:bg-white/70 hover:text-ink"
          >
            <ChevronsLeft
              size={20}
              strokeWidth={1.75}
              aria-hidden
              className={`shrink-0 transition-transform duration-slow ease-out-soft motion-reduce:transition-none ${collapsed ? "rotate-180" : ""}`}
            />
            <span className={`whitespace-nowrap transition-opacity duration-base ease-standard ${collapsed ? "sr-only opacity-0" : "opacity-100"}`}>{t("log.collapse")}</span>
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
          <aside className="pop relative h-full w-[256px] bg-[linear-gradient(180deg,#dcedf1_0%,var(--color-rail)_42%)] shadow-float">{render(false, false)}</aside>
        </div>
      ) : null}

      {/* Medium and wider windows. */}
      <aside
        data-collapsed={storedCollapsed}
        className={`relative z-10 hidden shrink-0 bg-[linear-gradient(180deg,#dcedf1_0%,var(--color-rail)_42%)] transition-[width] duration-slow ease-out-soft md:block ${storedCollapsed ? "w-[72px]" : "w-[256px]"}`}
      >
        {render(storedCollapsed, true)}
      </aside>
    </>
  );
}
