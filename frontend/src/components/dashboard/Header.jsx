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
      if (event.target?.closest?.("[data-notifications-panel]")) {
        return;
      }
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
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-slate-800 via-indigo-600 to-sky-500 opacity-90 dark:from-indigo-500 dark:via-indigo-400 dark:to-sky-400" />
      <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-80 rounded-full bg-gradient-to-bl from-indigo-500/[0.08] via-sky-500/[0.03] to-transparent blur-2xl dark:from-indigo-500/[0.14]" />

      <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {/* LEFT TITLE */}
        <div className="min-w-0 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/80 bg-indigo-50/85 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-700 shadow-sm dark:border-indigo-500/30 dark:bg-indigo-950/50 dark:text-indigo-300">
            <ShieldCheck size={13} />
            Executive Overview
          </div>

          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-[28px]">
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
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200/90 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-700 dark:hover:bg-indigo-950/30 dark:hover:text-indigo-300 sm:text-sm"
          />

          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200/90 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-700 dark:hover:bg-indigo-950/30 dark:hover:text-indigo-300 sm:text-sm"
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
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-slate-900 to-indigo-900 px-4 text-xs font-semibold text-white shadow-sm transition hover:from-slate-800 hover:to-indigo-800 active:scale-[0.98] dark:from-indigo-600 dark:to-indigo-500 dark:hover:from-indigo-500 dark:hover:to-indigo-400 sm:text-sm"
          >
            <Plus size={16} className="shrink-0" />
            <span>Add Expense</span>
          </button>
        </div>
      </div>

      {/* TODAY'S PULSE METRIC STRIP */}
      <div
        className={`relative mt-5 grid grid-cols-2 gap-2.5 border-t border-slate-200/75 pt-4 dark:border-slate-800/80 ${
          budgetLimit > 0 ? "sm:grid-cols-3 lg:grid-cols-5" : "sm:grid-cols-2 lg:grid-cols-4"
        }`}
      >
        <div className="sf-metric-tile flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Spent Today
            </p>
            <p className="mt-0.5 tabular-nums truncate text-sm font-extrabold text-slate-900 dark:text-white">
              {formatCurrency(todayExpense)}
            </p>
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-indigo-200/70 bg-indigo-50/80 text-indigo-600 dark:border-indigo-500/20 dark:bg-indigo-950/40 dark:text-indigo-300">
            <CalendarCheck2 size={15} />
          </span>
        </div>

        {budgetLimit > 0 && (
          <div className="sf-metric-tile flex items-center justify-between gap-2.5">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Budget Left
              </p>
              <p
                className={`mt-0.5 tabular-nums truncate text-sm font-extrabold ${
                  budgetRemaining >= 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {formatCurrency(Math.max(budgetRemaining, 0))}
              </p>
            </div>
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-[11px] font-extrabold ${
                budgetRemaining >= 0
                  ? "border-emerald-200/70 bg-emerald-50/80 text-emerald-600 dark:border-emerald-500/20 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : "border-rose-200/70 bg-rose-50/80 text-rose-600 dark:border-rose-500/20 dark:bg-rose-950/40 dark:text-rose-300"
              }`}
            >
              %
            </span>
          </div>
        )}

        <div className="sf-metric-tile flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Liquid Wallets
            </p>
            <p className="mt-0.5 tabular-nums truncate text-sm font-extrabold text-slate-900 dark:text-white">
              {formatCurrency(liquidBalance)}
            </p>
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-200/70 bg-sky-50/80 text-sky-600 dark:border-sky-500/20 dark:bg-sky-950/40 dark:text-sky-300">
            <Wallet size={15} />
          </span>
        </div>

        <Link
          to="/splits?mode=udhar&dir=they_owe"
          className="sf-metric-tile group flex items-center justify-between gap-2.5 border-emerald-200/75 hover:border-emerald-300 dark:border-emerald-900/50 dark:hover:border-emerald-700/70"
        >
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700/80 dark:text-emerald-400/80">
              Lena Hai
            </p>
            <p className="mt-0.5 tabular-nums truncate text-sm font-extrabold text-emerald-700 dark:text-emerald-300">
              {formatCurrency(toReceive)}
            </p>
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-200/70 bg-emerald-50 text-emerald-600 transition group-hover:scale-105 dark:border-emerald-500/25 dark:bg-emerald-950/50 dark:text-emerald-300">
            <ArrowDownLeft size={15} />
          </span>
        </Link>

        <Link
          to="/splits?mode=udhar&dir=i_owe"
          className="sf-metric-tile group col-span-2 flex items-center justify-between gap-2.5 border-rose-200/75 hover:border-rose-300 sm:col-span-1 dark:border-rose-900/50 dark:hover:border-rose-700/70"
        >
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700/80 dark:text-rose-400/80">
              Dena Hai
            </p>
            <p className="mt-0.5 tabular-nums truncate text-sm font-extrabold text-rose-700 dark:text-rose-300">
              {formatCurrency(toPay)}
            </p>
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-rose-200/70 bg-rose-50 text-rose-600 transition group-hover:scale-105 dark:border-rose-500/25 dark:bg-rose-950/50 dark:text-rose-300">
            <ArrowUpRight size={15} />
          </span>
        </Link>
      </div>
    </header>
  );
}
