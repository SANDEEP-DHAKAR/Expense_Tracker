import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  ChevronDown,
  LogOut,
  Moon,
  Pin,
  PinOff,
  Search,
  Sun,
  X,
} from "lucide-react";

import { AuthContext } from "../context/AuthContextValue";
import { ThemeContext } from "../context/ThemeContextValue";
import { MENU_GROUPS, TOP_NAV_ITEM } from "../config/navigation";

const STORAGE_KEY = "sf_sidebar_groups_v1";

function loadInitialGroups() {
  const defaults = {
    cashflow: true,
    accounts: false,
    planning: true,
    organization: false,
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return { ...defaults, ...parsed };
  } catch {
    return defaults;
  }
}

export function SidebarNavContent({
  onNavigate,
  collapsed = false,
  pinned = true,
  onTogglePin,
  onSearchFocusChange,
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { logout, user } = useContext(AuthContext);
  const { theme, toggleTheme } = useContext(ThemeContext);

  const [openGroups, setOpenGroups] = useState(loadInitialGroups);
  const [query, setQuery] = useState("");

  const toggleGroup = (groupId) => {
    setOpenGroups((prev) => {
      const next = { ...prev, [groupId]: !prev[groupId] };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const handleLogout = async () => {
    await logout();
    onNavigate?.();
    navigate("/login", { replace: true });
  };

  const displayName = user?.user?.name || user?.name || "Expense User";
  const displayEmail = user?.user?.email || user?.email || "Smart Finance";
  const TopIcon = TOP_NAV_ITEM.icon;

  const trimmedQuery = query.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    if (!trimmedQuery) return MENU_GROUPS;
    return MENU_GROUPS.map((group) => {
      const groupMatches = group.label.toLowerCase().includes(trimmedQuery);
      const matchingItems = groupMatches
        ? group.items
        : group.items.filter((item) =>
            item.label.toLowerCase().includes(trimmedQuery)
          );
      return { ...group, items: matchingItems };
    }).filter((group) => group.items.length > 0);
  }, [trimmedQuery]);

  const showTopDashboard =
    !trimmedQuery || TOP_NAV_ITEM.label.toLowerCase().includes(trimmedQuery);

  return (
    <div className="flex h-full flex-col">
      {/* BRAND HEADER + PIN TOGGLE */}
      <div
        className={`flex items-center border-b border-slate-200/75 pb-3.5 pt-0.5 dark:border-slate-800/80 ${
          collapsed ? "justify-center px-0" : "justify-between gap-2 px-1"
        }`}
      >
        <Link
          to="/dashboard"
          onClick={onNavigate}
          title="Expense Tracker — Dashboard"
          className={`group flex min-w-0 items-center gap-2.5 ${
            collapsed ? "justify-center" : ""
          }`}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl shadow-sm ring-1 ring-slate-200/80 transition-transform duration-200 group-hover:scale-[1.04] dark:ring-slate-700/80">
            <img
              src="/Expense-frontend-logo.png"
              alt="Expense Tracker Logo"
              className="h-full w-full object-cover"
            />
          </div>

          {!collapsed ? (
            <div className="min-w-0">
              <h1 className="truncate text-[14.5px] font-bold tracking-tight text-slate-900 dark:text-white">
                Expense Tracker
              </h1>
              <p className="truncate text-[11px] font-medium text-slate-400 dark:text-slate-500">
                Smart Finance OS
              </p>
            </div>
          ) : null}
        </Link>

        {!collapsed && onTogglePin ? (
          <button
            type="button"
            onClick={onTogglePin}
            title={
              pinned
                ? "Unpin sidebar (auto-collapse & open on hover)"
                : "Pin sidebar permanently open"
            }
            aria-label={pinned ? "Unpin sidebar" : "Pin sidebar permanently open"}
            aria-pressed={pinned}
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
              pinned
                ? "bg-indigo-50 text-indigo-600 hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
                : "text-slate-400 hover:bg-slate-200/60 hover:text-slate-800 dark:text-slate-500 dark:hover:bg-white/[0.08] dark:hover:text-white"
            }`}
          >
            {pinned ? <Pin size={15} /> : <PinOff size={15} />}
          </button>
        ) : null}
      </div>

      {/* QUICK MENU SEARCH (VISIBLE WHEN EXPANDED) */}
      {!collapsed ? (
        <div className="relative mt-3">
          <Search
            size={14}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => onSearchFocusChange?.(true)}
            onBlur={() => onSearchFocusChange?.(false)}
            placeholder="Quick find menu..."
            aria-label="Search sidebar menu"
            className="h-9 w-full rounded-xl border border-slate-200/80 bg-white/80 pl-8 pr-7 text-xs font-medium text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-500/15 dark:border-slate-800 dark:bg-white/[0.03] dark:text-slate-200 dark:placeholder:text-slate-500 dark:focus:border-indigo-500/60 dark:focus:bg-white/[0.05]"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear menu search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X size={13} />
            </button>
          ) : null}
        </div>
      ) : null}

      {/* NAVIGATION */}
      <nav
        aria-label="Main navigation"
        className="mt-3 min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-0.5"
      >
        {/* TOP OVERVIEW LINK */}
        {showTopDashboard ? (
          <NavLink
            to={TOP_NAV_ITEM.path}
            onClick={onNavigate}
            title={collapsed ? TOP_NAV_ITEM.label : undefined}
            className={({ isActive }) =>
              `group relative flex min-h-[38px] items-center rounded-xl text-[13px] font-semibold transition-all duration-150 ${
                collapsed ? "justify-center px-0" : "gap-2.5 px-2.5"
              } ${
                isActive
                  ? "bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200/90 dark:bg-white/[0.09] dark:text-white dark:ring-white/[0.08]"
                  : "text-slate-600 hover:bg-slate-200/50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.04] dark:hover:text-slate-100"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <TopIcon
                  size={17}
                  className={`shrink-0 transition-colors ${
                    isActive
                      ? "text-indigo-600 dark:text-indigo-400"
                      : "text-slate-400 group-hover:text-slate-700 dark:text-slate-500 dark:group-hover:text-slate-200"
                  }`}
                />
                {!collapsed ? (
                  <span className="truncate">{TOP_NAV_ITEM.label}</span>
                ) : null}
              </>
            )}
          </NavLink>
        ) : null}

        {/* COLLAPSIBLE MENUS WITH SUBMENUS */}
        {collapsed ? (
          <div className="space-y-1.5 pt-1">
            {MENU_GROUPS.map((group) => {
              const GroupIcon = group.icon;
              const hasActiveChild = group.items.some(
                (item) => item.path === pathname
              );

              return (
                <div
                  key={group.id}
                  title={group.label}
                  className={`flex h-10 w-full items-center justify-center rounded-xl transition-colors ${
                    hasActiveChild
                      ? "bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200/90 dark:bg-white/[0.09] dark:text-indigo-400 dark:ring-white/[0.08]"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  <GroupIcon size={18} />
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-1.5 pt-1">
            {filteredGroups.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-slate-400 dark:text-slate-500">
                No matching menu tabs
              </p>
            ) : (
              filteredGroups.map((group) => {
                const GroupIcon = group.icon;
                const hasActiveChild = group.items.some(
                  (item) => item.path === pathname
                );
                const isExpanded = openGroups[group.id] ?? false;
                const showChildren =
                  Boolean(trimmedQuery) || isExpanded || hasActiveChild;

                return (
                  <div key={group.id} className="rounded-xl">
                    {/* Parent Menu Row */}
                    <button
                      type="button"
                      onClick={() => toggleGroup(group.id)}
                      aria-expanded={showChildren}
                      className={`group flex min-h-[38px] w-full items-center justify-between gap-2 rounded-xl px-2.5 text-left text-[13px] font-semibold transition-colors ${
                        hasActiveChild
                          ? "text-slate-900 dark:text-white"
                          : "text-slate-600 hover:bg-slate-200/45 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/[0.04] dark:hover:text-white"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <GroupIcon
                          size={16}
                          className={
                            hasActiveChild
                              ? "shrink-0 text-indigo-600 dark:text-indigo-400"
                              : "shrink-0 text-slate-400 group-hover:text-slate-700 dark:text-slate-500 dark:group-hover:text-slate-200"
                          }
                        />
                        <span className="truncate">{group.label}</span>
                      </span>

                      <span className="flex shrink-0 items-center gap-1.5">
                        {!showChildren ? (
                          <span className="rounded-md bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-white/[0.06] dark:text-slate-400">
                            {group.items.length}
                          </span>
                        ) : null}
                        <ChevronDown
                          size={14}
                          className={`text-slate-400 transition-transform duration-200 dark:text-slate-500 ${
                            showChildren ? "rotate-0" : "-rotate-90"
                          }`}
                        />
                      </span>
                    </button>

                    {/* Smooth CSS Grid Accordion Submenu */}
                    <div
                      className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                        showChildren
                          ? "grid-rows-[1fr] opacity-100"
                          : "grid-rows-[0fr] opacity-0"
                      }`}
                    >
                      <div className="overflow-hidden">
                        <div className="space-y-0.5 pb-1 pl-4 pt-1">
                          {group.items.map((item) => {
                            const SubIcon = item.icon;
                            return (
                              <NavLink
                                key={item.path}
                                to={item.path}
                                onClick={onNavigate}
                                className={({ isActive }) =>
                                  `group relative flex min-h-[35px] items-center gap-2.5 rounded-xl px-2.5 text-[13px] transition-all duration-150 ${
                                    isActive
                                      ? "bg-white font-semibold text-indigo-700 shadow-sm ring-1 ring-slate-200/90 dark:bg-white/[0.08] dark:text-white dark:ring-white/[0.08]"
                                      : "font-medium text-slate-600 hover:bg-slate-200/45 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.04] dark:hover:text-slate-100"
                                  }`
                                }
                              >
                                {({ isActive }) => (
                                  <>
                                    <SubIcon
                                      size={15}
                                      className={`shrink-0 transition-colors ${
                                        isActive
                                          ? "text-indigo-600 dark:text-indigo-400"
                                          : "text-slate-400 group-hover:text-slate-700 dark:text-slate-500 dark:group-hover:text-slate-200"
                                      }`}
                                    />
                                    <span className="truncate">{item.label}</span>
                                  </>
                                )}
                              </NavLink>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </nav>

      {/* UNDERSTATED AESTHETIC FOOTER */}
      <div className="mt-3 space-y-2.5 border-t border-slate-200/75 pt-3 dark:border-slate-800/80">
        {collapsed ? (
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === "dark" ? "Switch to Light" : "Switch to Dark"}
              aria-label="Toggle Theme"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            <Link
              to="/settings"
              onClick={onNavigate}
              title={`${displayName} — Settings`}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700 transition hover:ring-2 hover:ring-indigo-400/50 dark:bg-indigo-500/20 dark:text-indigo-300"
            >
              {displayName?.charAt(0)?.toUpperCase()}
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              title="Logout"
              aria-label="Logout"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:text-slate-500 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
            >
              <LogOut size={15} />
            </button>
          </div>
        ) : (
          <>
            {/* Subtle Segmented Theme Switch */}
            <div
              role="group"
              aria-label="Theme switcher"
              className="grid grid-cols-2 gap-1 rounded-xl bg-slate-200/60 p-1 dark:bg-white/[0.04]"
            >
              <button
                type="button"
                onClick={() => {
                  if (theme !== "light") toggleTheme();
                }}
                className={`flex h-7 items-center justify-center gap-1.5 rounded-lg text-[11.5px] font-semibold transition-all ${
                  theme === "light"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                <Sun size={13} />
                <span>Light</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (theme !== "dark") toggleTheme();
                }}
                className={`flex h-7 items-center justify-center gap-1.5 rounded-lg text-[11.5px] font-semibold transition-all ${
                  theme === "dark"
                    ? "bg-slate-800 text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                <Moon size={13} />
                <span>Dark</span>
              </button>
            </div>

            {/* Minimal Account Row */}
            <div className="flex items-center justify-between gap-2 px-0.5">
              <Link
                to="/settings"
                onClick={onNavigate}
                title="Account Settings"
                className="group flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-1 py-1 transition-colors hover:bg-slate-200/50 dark:hover:bg-white/[0.04]"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100/90 text-xs font-bold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                  {displayName?.charAt(0)?.toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-semibold text-slate-800 group-hover:text-slate-950 dark:text-slate-200 dark:group-hover:text-white">
                    {displayName}
                  </p>
                  <p className="truncate text-[11px] text-slate-400 dark:text-slate-500">
                    {displayEmail}
                  </p>
                </div>
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                title="Logout"
                aria-label="Logout"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-slate-500 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
              >
                <LogOut size={15} />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function Sidebar({ pinned = true, onTogglePin }) {
  const [hoverOpen, setHoverOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const closeTimerRef = useRef(null);
  const suppressHoverRef = useRef(false);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const handleMouseEnter = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (!pinned && !suppressHoverRef.current) {
      setHoverOpen(true);
    }
  };

  const handleMouseLeave = () => {
    suppressHoverRef.current = false;
    if (pinned || searchFocused) return;
    closeTimerRef.current = setTimeout(() => {
      setHoverOpen(false);
    }, 140);
  };

  const handleTogglePin = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (pinned) {
      // Unpinning: collapse immediately and wait for next hover
      suppressHoverRef.current = true;
      setHoverOpen(false);
    } else {
      // Pinning: stay open permanently
      suppressHoverRef.current = false;
      setHoverOpen(true);
    }
    onTogglePin?.();
  };

  const isExpanded = pinned || hoverOpen || searchFocused;
  const isFloatingHover = !pinned && isExpanded;

  return (
    <aside
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`fixed inset-y-0 left-0 z-40 hidden border-r border-slate-200/85 bg-[#f8fafd]/95 py-4 backdrop-blur-xl transition-[width,padding,box-shadow] duration-200 ease-out lg:flex lg:flex-col dark:border-slate-800/80 dark:bg-[#0a0f1a]/95 ${
        isExpanded ? "w-[272px] px-3.5" : "w-[76px] px-2.5"
      } ${
        isFloatingHover
          ? "shadow-[16px_0_40px_-15px_rgba(15,23,42,0.22)] dark:shadow-[16px_0_40px_-15px_rgba(0,0,0,0.65)]"
          : ""
      }`}
    >
      <SidebarNavContent
        collapsed={!isExpanded}
        pinned={pinned}
        onTogglePin={handleTogglePin}
        onSearchFocusChange={(focused) => {
          setSearchFocused(focused);
          if (!focused && !pinned) {
            closeTimerRef.current = setTimeout(() => {
              setHoverOpen(false);
            }, 140);
          }
        }}
      />
    </aside>
  );
}
