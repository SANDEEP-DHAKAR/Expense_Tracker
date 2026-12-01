import { useContext, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  BarChart3,
  FolderKanban,
  LogOut,
  Megaphone,
  Moon,
  Pin,
  PinOff,
  ReceiptText,
  Sun,
  Users,
} from "lucide-react";
import { AdminAuthContext } from "../context/AdminAuthContextValue";

const navGroups = [
  {
    title: "Operations",
    items: [
      { label: "Dashboard", path: "/dashboard", icon: BarChart3 },
      { label: "User Accounts", path: "/users", icon: Users },
      { label: "Platform Expenses", path: "/expenses", icon: ReceiptText },
    ],
  },
  {
    title: "Governance",
    items: [
      { label: "Global Categories", path: "/categories", icon: FolderKanban },
      { label: "Broadcasts", path: "/broadcasts", icon: Megaphone },
    ],
  },
];

export default function Sidebar({
  isPinned = true,
  onTogglePin,
  isDark = true,
  onToggleTheme,
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { adminUser, logout } = useContext(AdminAuthContext);
  const [isHovered, setIsHovered] = useState(false);

  const expanded = isPinned || isHovered;

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <aside
      onMouseEnter={() => {
        if (!isPinned) setIsHovered(true);
      }}
      onMouseLeave={() => setIsHovered(false)}
      className={`fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-slate-200/90 bg-white/95 backdrop-blur-xl transition-all duration-300 dark:border-slate-800/90 dark:bg-[#090e1a]/95 xl:flex ${
        expanded ? "w-[268px]" : "w-[78px]"
      } ${
        !isPinned && isHovered
          ? "shadow-2xl shadow-indigo-950/20 dark:shadow-black/70"
          : "shadow-sm"
      }`}
    >
      {/* BRAND HEADER + PIN TOGGLE */}
      <div className="flex h-[72px] items-center justify-between gap-2 border-b border-slate-200/80 px-4 dark:border-slate-800/80">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-indigo-200/80 bg-slate-900 shadow-sm dark:border-indigo-500/30">
            <img
              src="/Expense-admin-logo.png"
              alt="Admin Logo"
              className="h-full w-full object-cover"
            />
          </div>

          {expanded && (
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
                Smart Finance
              </p>
              <span className="inline-flex items-center rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                Admin Console
              </span>
            </div>
          )}
        </div>

        {expanded && (
          <button
            type="button"
            onClick={onTogglePin}
            title={
              isPinned
                ? "Unpin sidebar (auto-open on hover)"
                : "Pin sidebar open permanently"
            }
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition ${
              isPinned
                ? "border-indigo-200/80 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-950/60 dark:text-indigo-300"
                : "border-slate-200 bg-slate-50 text-slate-500 hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
            }`}
          >
            {isPinned ? <Pin size={14} /> : <PinOff size={14} />}
          </button>
        )}
      </div>

      {/* NAVIGATION GROUPS */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {navGroups.map((group) => (
          <div key={group.title}>
            {expanded ? (
              <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">
                {group.title}
              </p>
            ) : (
              <div className="mx-3 mb-2 border-t border-slate-200/70 dark:border-slate-800/80" />
            )}

            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.path;

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    title={!expanded ? item.label : undefined}
                    className={`group relative flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-all duration-200 ${
                      !expanded ? "justify-center px-0" : ""
                    } ${
                      isActive
                        ? "bg-indigo-50/95 text-indigo-700 shadow-sm ring-1 ring-indigo-200/80 dark:bg-indigo-600/15 dark:text-indigo-300 dark:ring-indigo-500/30"
                        : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-white"
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                        isActive
                          ? "bg-indigo-600 text-white shadow-sm"
                          : "bg-slate-100 text-slate-500 group-hover:bg-indigo-50 group-hover:text-indigo-600 dark:bg-slate-800/90 dark:text-slate-400 dark:group-hover:bg-indigo-950/60 dark:group-hover:text-indigo-300"
                      }`}
                    >
                      <Icon size={17} />
                    </span>

                    {expanded && <span className="truncate">{item.label}</span>}

                    {isActive && expanded && (
                      <span className="ml-auto h-1.5 w-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400" />
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* BOTTOM UTILITY SECTION */}
      <div className="space-y-2.5 border-t border-slate-200/80 p-3 dark:border-slate-800/80">
        {expanded ? (
          <div className="sf-admin-subcard p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Core Systems
                </span>
              </div>
              <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                Operational
              </span>
            </div>

            <div className="mt-2.5 flex items-center justify-between border-t border-slate-200/70 pt-2.5 dark:border-slate-800">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Appearance
              </span>
              <button
                type="button"
                onClick={onToggleTheme}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {isDark ? <Sun size={12} /> : <Moon size={12} />}
                <span>{isDark ? "Light" : "Dark"}</span>
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={onToggleTheme}
            title={isDark ? "Switch to Light mode" : "Switch to Dark mode"}
            className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          >
            {isDark ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        )}

        {expanded && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 dark:border-slate-800/80 dark:bg-slate-900/50">
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                {adminUser?.user?.name || "Super Admin"}
              </p>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {adminUser?.user?.email || "admin@example.com"}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Logout"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-rose-200/80 bg-rose-50 text-rose-600 transition hover:bg-rose-100 dark:border-rose-500/20 dark:bg-rose-950/40 dark:text-rose-400"
            >
              <LogOut size={14} />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
