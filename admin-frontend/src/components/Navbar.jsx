import { useContext } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  BarChart3,
  FolderKanban,
  LogOut,
  Megaphone,
  Moon,
  ReceiptText,
  ShieldCheck,
  Sun,
  User,
  Users,
} from "lucide-react";
import { AdminAuthContext } from "../context/AdminAuthContextValue";

const mobileItems = [
  { label: "Dashboard", path: "/dashboard", icon: BarChart3 },
  { label: "Users", path: "/users", icon: Users },
  { label: "Expenses", path: "/expenses", icon: ReceiptText },
  { label: "Categories", path: "/categories", icon: FolderKanban },
  { label: "Broadcasts", path: "/broadcasts", icon: Megaphone },
];

const ROUTE_TITLES = {
  "/dashboard": { title: "Command Overview", subtitle: "Real-time platform metrics" },
  "/users": { title: "User Governance", subtitle: "Accounts, status & audit logs" },
  "/expenses": { title: "Platform Ledger", subtitle: "Cross-user transaction monitor" },
  "/categories": { title: "Global Catalog", subtitle: "Default categories & trends" },
  "/broadcasts": { title: "Communications", subtitle: "System-wide announcements" },
};

export default function Navbar({ isDark = true, onToggleTheme }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { logout, adminUser } = useContext(AdminAuthContext);

  const meta = ROUTE_TITLES[pathname] || {
    title: "Admin Console",
    subtitle: "Platform governance",
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/85 bg-white/85 px-4 py-3 backdrop-blur-xl dark:border-slate-800/85 dark:bg-[#090e1a]/85 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between gap-4">
        {/* LEFT BRAND / PAGE CONTEXT */}
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 to-indigo-700 text-white shadow-sm xl:hidden">
            <ShieldCheck size={19} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-base font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-lg">
                {meta.title}
              </h2>
              <span className="hidden rounded-full border border-indigo-200/80 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700 sm:inline-flex dark:border-indigo-500/30 dark:bg-indigo-950/60 dark:text-indigo-300">
                Root
              </span>
            </div>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {meta.subtitle} • {adminUser?.user?.email || "admin@example.com"}
            </p>
          </div>
        </div>

        {/* RIGHT ACTIONS */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={onToggleTheme}
            title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-600 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-indigo-700 dark:hover:text-indigo-300"
          >
            {isDark ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          {/* ADMIN BADGE */}
          <div className="hidden items-center gap-2.5 rounded-xl border border-slate-200/90 bg-slate-50/90 px-3 py-1.5 sm:flex dark:border-slate-800 dark:bg-slate-900/90">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-sky-600 text-white shadow-sm">
              <User size={14} />
            </div>
            <div className="hidden md:block">
              <p className="text-xs font-bold leading-none text-slate-900 dark:text-white">
                Super Admin
              </p>
              <p className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold leading-none text-emerald-600 dark:text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Online
              </p>
            </div>
          </div>

          {/* LOGOUT */}
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-rose-200/90 bg-rose-50/90 px-3 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/25 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
          >
            <LogOut size={14} />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>

      {/* MOBILE NAVIGATION TABS */}
      <nav className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5 xl:hidden">
        {mobileItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.path;

          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={`group flex min-h-9 min-w-0 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition-all duration-200 ${
                isActive
                  ? "bg-indigo-600 text-white shadow-sm dark:bg-indigo-600"
                  : "border border-slate-200/80 bg-slate-50/80 text-slate-600 hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              <Icon size={14} className="shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </header>
  );
}
