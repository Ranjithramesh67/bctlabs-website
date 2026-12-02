"use client";

import { useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { AppLogo } from "@/components/app-logo";

export type NavItem = {
  label: string;
  href: string;
  icon: string;
  /** Route prefix used for active-state matching (defaults to the href path). */
  match?: string;
  /** Match the full path *and* the `pages` query parameter. */
  pages?: string;
  /** Sidebar group heading rendered above the first entry of the group. */
  section?: string;
};

export type NavSubmenu = {
  label: string;
  /** Default destination when the parent label is clicked. */
  href?: string;
  icon: string;
  match: string[];
  items: NavItem[];
  section?: string;
};

export type NavEntry = NavItem | NavSubmenu;

type Props = {
  appName: string;
  appLogo: string;
  entries: NavEntry[];
  hasDashboardHeader?: boolean;
  /** Called when a menu link is followed, so the mobile drawer can close. */
  onNavigate?: () => void;
};

function isSubmenu(entry: NavEntry): entry is NavSubmenu {
  return "items" in entry;
}

function hrefPath(href: string): string {
  return href.split("?")[0];
}

function matchesPath(pathname: string, item: NavItem): boolean {
  const target = hrefPath(item.match ?? item.href);
  return pathname === target || pathname.startsWith(`${target}/`);
}

function isItemActive(
  pathname: string,
  pages: string | null,
  item: NavItem,
): boolean {
  if (!matchesPath(pathname, item)) {
    return false;
  }
  if (item.pages !== undefined) {
    return pages === item.pages;
  }
  return true;
}

function entryMatches(entry: NavEntry, query: string): NavEntry | null {
  const needle = query.trim().toLowerCase();
  if (!needle) return entry;

  if (isSubmenu(entry)) {
    const selfMatch = entry.label.toLowerCase().includes(needle);
    const items = selfMatch
      ? entry.items
      : entry.items.filter((item) =>
          item.label.toLowerCase().includes(needle),
        );
    if (!selfMatch && items.length === 0) return null;
    return { ...entry, items };
  }

  return entry.label.toLowerCase().includes(needle) ? entry : null;
}

export function AdminSidebar({
  appName,
  appLogo,
  entries,
  onNavigate,
}: Props) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const pages = searchParams.get("pages");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [query, setQuery] = useState("");

  const visibleEntries = useMemo(() => {
    if (!query.trim()) return entries;
    return entries
      .map((entry) => entryMatches(entry, query))
      .filter((entry): entry is NavEntry => entry !== null);
  }, [entries, query]);

  return (
    <div className="main-sidebar">
      <aside id="sidebar-wrapper">
        <div className="admin-sidebar-brand">
          <a
            href="/admin/dashboard"
            className="admin-sidebar-logo"
            onClick={onNavigate}
            aria-label={appName}
          >
            <AppLogo src={appLogo} width={200} alt={appName} />
          </a>
          <button
            type="button"
            className="admin-sidebar-close d-lg-none"
            aria-label="Close menu"
            onClick={onNavigate}
          >
            <i className="fas fa-times"></i>
          </button>
        </div>

        <div className="admin-nav-search">
          <i className="fas fa-search admin-nav-search-icon"></i>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter menu"
            aria-label="Filter navigation"
          />
        </div>

        <ul className="sidebar-menu">
          {visibleEntries.map((entry, index) => {
            const previous = visibleEntries[index - 1];
            const showSection =
              entry.section !== undefined &&
              (!previous || previous.section !== entry.section);

            if (isSubmenu(entry)) {
              const active = entry.items.some((item) =>
                isItemActive(pathname, pages, item),
              );
              const isOpen =
                expanded[entry.label] ?? (active || Boolean(query));
              return (
                <li
                  key={entry.label}
                  className={`side-menus has-submenu ${
                    isOpen ? "submenu-open" : ""
                  }`.trim()}
                >
                  {showSection ? (
                    <div className="menu-header side-menus">
                      {entry.section}
                    </div>
                  ) : null}
                  <div
                    className={`admin-submenu-head ${active ? "active" : ""}`.trim()}
                  >
                    <a
                      className="nav-link has-submenu-toggle"
                      href={entry.href ?? entry.items[0]?.href ?? "#"}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                    >
                      <i className={entry.icon}></i>
                      <span className="menu-text-wrap">{entry.label}</span>
                    </a>
                    <button
                      type="button"
                      className="submenu-chevron"
                      aria-label={`${isOpen ? "Collapse" : "Expand"} ${entry.label}`}
                      aria-expanded={isOpen}
                      onClick={() =>
                        setExpanded((current) => ({
                          ...current,
                          [entry.label]: !isOpen,
                        }))
                      }
                    >
                      <i
                        className={`fas fa-chevron-down submenu-toggle ${
                          isOpen ? "open" : ""
                        }`}
                      ></i>
                    </button>
                  </div>
                  {isOpen ? (
                    <ul className="submenu">
                      {entry.items.map((item) => (
                        <li
                          key={item.href}
                          className={
                            isItemActive(pathname, pages, item) ? "active" : ""
                          }
                        >
                          <a
                            className="nav-link"
                            href={item.href}
                            onClick={onNavigate}
                          >
                            <i className={item.icon}></i>
                            <span className="menu-text-wrap">{item.label}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              );
            }

            const active = isItemActive(pathname, pages, entry);
            return (
              <li key={entry.href} className={active ? "active" : ""}>
                {showSection ? (
                  <div className="menu-header side-menus">{entry.section}</div>
                ) : null}
                <a
                  className="nav-link"
                  href={entry.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                >
                  <i className={entry.icon}></i>
                  <span className="menu-text-wrap">{entry.label}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </aside>
    </div>
  );
}
