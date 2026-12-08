"use client";
// App sidebar (design.md 6.1 and 7.3). Owner: Person A.
// Expanded 240 px, collapsed 64 px, state saved in localStorage, Cmd/Ctrl+B
// toggles, compact windows (under 720 px) become a drawer closed by Esc,
// scrim click or selection. Group labels hide when collapsed.
import { Bot, BarChart3, Briefcase, CalendarDays, ChevronLeft, DoorOpen, Inbox, LayoutDashboard, LogIn, Settings, Clock, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ComponentType } from "react";
import { t } from "@/lib/i18n";
import { canSee, type RoleName } from "@/lib/roles";
import { IconButton } from "@/components/ui/IconButton";

type Item = { key: string; href: string; section: Parameters<typeof canSee>[0]; icon: ComponentType<{ size?: number; "aria-hidden"?: boolean }> };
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
  const collapsed = useSyncExternalStore(subscribeCollapsed, readCollapsed, readCollapsedOnServer);
  const toggle = () => writeCollapsed(!readCollapsed());
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggle();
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

  const body = (
    <nav aria-label="Main" className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-3 px-4 pt-7">
        {brand.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={brand.logoUrl} alt="" className="size-8 shrink-0 rounded-full object-cover" />
        ) : (
          <span aria-hidden className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-tint text-[14px] font-semibold text-brand-strong">
            {brand.name.charAt(0).toUpperCase()}
          </span>
        )}
        {collapsed ? (
          <span className="sr-only">{brand.name}</span>
        ) : (
          <span className="truncate text-[16px] font-semibold text-ink" title={brand.name}>
            {brand.name}
          </span>
        )}
      </div>


      <div className="flex-1 overflow-y-auto px-2 pb-2">
        {visibleGroups.map((group) => (
          <div key={group.label} className="mb-3">
            <p
              className={`px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted transition-opacity duration-base ease-standard ${collapsed ? "opacity-0" : "opacity-100"}`}
              aria-hidden={collapsed}
            >
              {group.label}
            </p>
            <ul className="flex flex-col gap-0.5">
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
                      className={`group relative flex h-10 items-center gap-3 rounded-control px-3 text-[15px] transition-colors duration-fast ease-standard ${
                        active ? "bg-tint font-medium text-brand-strong" : "text-ink hover:bg-tint"
                      } ${collapsed ? "justify-center px-0" : ""}`}
                    >
                      {active ? <span className="absolute left-0 top-1.5 h-[calc(100%-12px)] w-[3px] rounded-full bg-brand" aria-hidden /> : null}
                      <Icon size={20} aria-hidden />
                      <span className={collapsed ? "sr-only" : ""}>{label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        {role === undefined ? (
          <p className={`px-3 pt-2 text-[12px] text-muted ${collapsed ? "sr-only" : ""}`}>
            <LogIn size={14} aria-hidden className="mr-1 inline" />
            Sign-in arrives in Phase 1; all items show for now.
          </p>
        ) : null}
      </div>

      <div className="flex items-center justify-between border-t border-line p-2">
        <IconButton
          label={collapsed ? t("sidebar.expand") : t("sidebar.collapse")}
          aria-expanded={!collapsed}
          onClick={toggle}
          icon={
            <ChevronLeft
              size={20}
              aria-hidden
              className={`transition-transform duration-slow ease-out-soft motion-reduce:transition-none ${collapsed ? "rotate-180" : ""}`}
            />
          }
        />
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
        className="fixed left-3 top-3 z-30 inline-flex size-10 items-center justify-center rounded-icon bg-surface text-ink shadow-float md:hidden"
      >
        <span aria-hidden className="text-lg leading-none">≡</span>
      </button>
      {drawerOpen ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button type="button" aria-label={t("sidebar.close")} className="absolute inset-0 bg-ink/30" onClick={() => setDrawerOpen(false)} />
          <aside className="relative h-full w-60 bg-surface shadow-float">{body}</aside>
        </div>
      ) : null}

      {/* Medium and wider windows. */}
      <aside
        data-collapsed={collapsed}
        className={`hidden shrink-0 border-r border-line bg-surface transition-[width] duration-slow ease-out-soft md:block ${collapsed ? "w-16" : "w-60"}`}
      >
        {body}
      </aside>
    </>
  );
}
