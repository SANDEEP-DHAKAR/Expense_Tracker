import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarCheck2,
  Plus,
  RefreshCcw,
  ShieldCheck,
  Wallet,
} from "lucide-react";

import NotificationBell from "../NotificationBell";
import NotificationsPanel from "../NotificationsPanel";
import MonthlyPdfButton from "../MonthlyPdfButton";

import { useDashboard } from "../../context/DashboardContextValue";
import { formatCurrency } from "../../utils/format";

export default function Header() {
  const {
    summary,
    notifications = [],
    notificationsCount = 0,
    refresh,
    loading,
  } = useDashboard();

  const [showNotifications, setShowNotifications] = useState(false);
  const notificationRef = useRef(null);

  const todayExpense = Number(summary?.summary?.today_expense ?? 0);
  const budgetRemaining = Number(summary?.budget?.remaining ?? 0);
  const budgetLimit = Number(
    summary?.budget?.budget || summary?.budget?.monthly_limit || 0
  );
  const liquidBalance = Number(
    summary?.accounts?.summary?.total_liquid_balance ?? 0
  );
  const toReceive = Number(summary?.splits?.summary?.total_to_receive ?? 0);
  const toPay = Number(summary?.splits?.summary?.total_to_pay ?? 0);

  const scrollToAddExpense = () => {
    const el = document.getElementById("quick-add-expense");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      const input =
        document.getElementById("quick-add-amount") ||
        document.getElementById("quick-add-note");
      if (input) {
        setTimeout(() => {
          input.focus();
          input.select?.();
        }, 350);
      }
      el.classList.add("ring-2", "ring-indigo-500/60");
      setTimeout(() => {
        el.classList.remove("ring-2", "ring-indigo-500/60");
      }, 1500);
    }
  };

  useEffect(() => {
    function handleClickOutside(event) {
      if (
        notificationRef.current &&
        !notificationRef.current.contains(event.target)
      ) {
        setShowNotifications(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  return (
    <header className="sf-card relative z-20 overflow-hidden p-5 sm:p-6">
      <div className="pointer-events-none absolute right-0 top-0 h-36 w-72 bg-gradient-to-bl from-indigo-500/[0.06] via-slate-500/[0.02] to-transparent dark:from-indigo-500/[0.1]" />

      <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {/* LEFT TITLE */}
        <div className="min-w-0 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/80 bg-indigo-50/80 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-950/50 dark:text-indigo-300">
            <ShieldCheck size={13} />
            Financial Overview
          </div>

          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Smart Finance Dashboard
          </h1>

          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Monitor cashflow, budgets, wallets, bills, and Lena-Dena at a glance.
          </p>
        </div>

        {/* RIGHT ACTIONS */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 lg:justify-end">
          <div className="relative shrink-0" ref={notificationRef}>
            <NotificationBell
              count={notificationsCount}
              onClick={() => setShowNotifications((current) => !current)}
            />

            {showNotifications && (
              <div className="absolute right-0 top-12 z-[99999]">
                <NotificationsPanel
                  notifications={notifications}
                  onClose={() => setShowNotifications(false)}
                  onRead={refresh}
                />
              </div>
            )}
          </div>

          <MonthlyPdfButton
            label="PDF"
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-700 dark:hover:bg-indigo-950/30 dark:hover:text-indigo-300 sm:text-sm"
          />

          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-700 dark:hover:bg-indigo-950/30 dark:hover:text-indigo-300 sm:text-sm"
          >
            <RefreshCcw
              size={15}
              className={`shrink-0 ${loading ? "animate-spin" : ""}`}
            />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={scrollToAddExpense}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.98] dark:bg-indigo-600 dark:hover:bg-indigo-500 sm:text-sm"
          >
            <Plus size={16} className="shrink-0" />
            <span>Add Expense</span>
          </button>
        </div>
      </div>

      {/* TODAY'S PULSE STRIP */}
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-200/75 pt-3.5 text-xs dark:border-slate-800/80">
        <div className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100/90 px-2.5 py-1.5 font-semibold text-slate-700 dark:bg-slate-900 dark:text-slate-300">
          <CalendarCheck2 size={13} className="text-indigo-600 dark:text-indigo-400" />
          <span>Spent Today:</span>
          <span className="tabular-nums font-bold text-slate-900 dark:text-white">
            {formatCurrency(todayExpense)}
          </span>
        </div>

        {budgetLimit > 0 && (
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100/90 px-2.5 py-1.5 font-semibold text-slate-700 dark:bg-slate-900 dark:text-slate-300">
            <span>Budget Left:</span>
            <span
              className={`tabular-nums font-bold ${
                budgetRemaining >= 0
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-rose-600 dark:text-rose-400"
              }`}
            >
              {formatCurrency(Math.max(budgetRemaining, 0))}
            </span>
          </div>
        )}

        <div className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100/90 px-2.5 py-1.5 font-semibold text-slate-700 dark:bg-slate-900 dark:text-slate-300">
          <Wallet size={13} className="text-sky-600 dark:text-sky-400" />
          <span>Liquid:</span>
          <span className="tabular-nums font-bold text-slate-900 dark:text-white">
            {formatCurrency(liquidBalance)}
          </span>
        </div>

        <Link
          to="/splits?mode=udhar&dir=they_owe"
          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 font-bold text-emerald-700 transition hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          <ArrowDownLeft size={13} />
          <span>Lena:</span>
          <span className="tabular-nums">{formatCurrency(toReceive)}</span>
        </Link>

        <Link
          to="/splits?mode=udhar&dir=i_owe"
          className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 font-bold text-rose-700 transition hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300"
        >
          <ArrowUpRight size={13} />
          <span>Dena:</span>
          <span className="tabular-nums">{formatCurrency(toPay)}</span>
        </Link>
      </div>
    </header>
  );
}
