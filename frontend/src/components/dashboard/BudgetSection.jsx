import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Calendar,
  Flame,
  PiggyBank,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import toast from "react-hot-toast";
import { setBudget } from "../../api/budgets";
import { useDashboard } from "../../context/DashboardContextValue";
import { formatCurrency } from "../../utils/format";
import BudgetProgress from "../BudgetProgress";
import MonthlyBudgetModal from "./MonthlyBudgetModal";

const QUICK_LIMIT_PRESETS = [10000, 15000, 25000, 50000];

export default function BudgetSection() {
  const { summary, refresh } = useDashboard();
  const [showAnalysisModal, setShowAnalysisModal] = useState(false);
  const [savingPreset, setSavingPreset] = useState(null);
  const [daysLeftInMonth] = useState(() => {
    const now = new Date();
    const totalDays = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      0
    ).getDate();
    return Math.max(totalDays - now.getDate() + 1, 1);
  });

  const spent = Number(summary?.budget?.spent || 0);
  const total = Number(
    summary?.budget?.budget ||
      summary?.budget?.monthly_limit ||
      0
  );
  const remaining = Math.max(total - spent, 0);
  const todaySpend = Number(summary?.summary?.today_expense || 0);
  const monthlySpend = Number(summary?.summary?.monthly_expense || 0);
  const avgDailySpend = Number(
    summary?.insights?.overview?.avg_daily_spend || 0
  );
  const projectedSpend = Number(
    summary?.insights?.overview?.projected_spend || 0
  );
  const recurringCommitment = Number(
    summary?.recurring?.summary?.monthly_commitment || 0
  );

  const percent =
    total > 0 ? Math.min(Math.round((spent / total) * 100), 100) : 0;
  const dailySafeCap = total > 0 ? Math.round(remaining / daysLeftInMonth) : 0;
  const isProjectedOver = total > 0 && projectedSpend > total;

  const handleQuickPresetBudget = async (presetAmount) => {
    try {
      setSavingPreset(presetAmount);
      const currentMonth = new Date().toISOString().slice(0, 7);
      await setBudget({ monthly_limit: presetAmount, month: currentMonth });
      toast.success(`Monthly budget set to ${formatCurrency(presetAmount)}`);
      await refresh?.();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to set budget");
    } finally {
      setSavingPreset(null);
    }
  };

  return (
    <>
      <section className="sf-card sf-card-hover relative flex h-full flex-col justify-between overflow-hidden p-5">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-indigo-600 via-blue-500 to-slate-700 opacity-85" />

        <div className="flex flex-1 flex-col">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-200/80 bg-indigo-50/90 text-indigo-700 shadow-sm dark:border-indigo-500/20 dark:bg-indigo-950/60 dark:text-indigo-300">
                <Wallet size={18} />
              </div>

              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Monthly Budget
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Control your monthly limit
                </p>
              </div>
            </div>

            <div
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                percent >= 100
                  ? "border-rose-200/80 bg-rose-50 text-rose-700 dark:border-rose-500/20 dark:bg-rose-950/60 dark:text-rose-300"
                  : percent >= 80
                    ? "border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-500/20 dark:bg-amber-950/60 dark:text-amber-300"
                    : "border-indigo-200/80 bg-indigo-50 text-indigo-700 dark:border-indigo-500/20 dark:bg-indigo-950/60 dark:text-indigo-300"
              }`}
            >
              <TrendingUp size={12} />
              <span className="tabular-nums">{percent}%</span>
            </div>
          </div>

          <BudgetProgress
            spent={spent}
            budget={total}
            onUpdate={refresh}
          />

          {/* SMART BUDGET INSIGHTS & QUICK LIMIT STRIP */}
          <div className="mt-3 flex flex-1 flex-col justify-between gap-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="sf-metric-tile">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Daily Burn
                  </span>
                  <Flame size={12} className="text-amber-500" />
                </div>
                <p className="tabular-nums mt-0.5 text-sm font-extrabold text-slate-900 dark:text-white">
                  {formatCurrency(avgDailySpend)}/d
                </p>
                <p className="tabular-nums mt-0.5 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  Today: {formatCurrency(todaySpend)}
                </p>
              </div>

              <div className="sf-metric-tile">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {total > 0 ? "Safe Cap" : "Month Spent"}
                  </span>
                  <ShieldCheck
                    size={12}
                    className={
                      isProjectedOver
                        ? "text-rose-500"
                        : "text-emerald-600 dark:text-emerald-400"
                    }
                  />
                </div>
                <p
                  className={`tabular-nums mt-0.5 text-sm font-extrabold ${
                    isProjectedOver
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-slate-900 dark:text-white"
                  }`}
                >
                  {total > 0
                    ? `${formatCurrency(dailySafeCap)}/d`
                    : formatCurrency(monthlySpend)}
                </p>
                <p className="tabular-nums mt-0.5 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  {total > 0
                    ? `${daysLeftInMonth}d left in month`
                    : `Est: ${formatCurrency(projectedSpend, true)}/mo`}
                </p>
              </div>
            </div>

            {total <= 0 ? (
              <div className="sf-subcard p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                    <Sparkles size={11} />
                    Quick Set Monthly Limit
                  </span>
                  <span className="text-[10px] font-semibold text-slate-400">
                    1-tap apply
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {QUICK_LIMIT_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={savingPreset !== null}
                      onClick={() => handleQuickPresetBudget(preset)}
                      className="tabular-nums rounded-lg border border-slate-200/90 bg-white py-1.5 text-[11px] font-bold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-600 dark:hover:bg-indigo-950/50 dark:hover:text-indigo-300"
                    >
                      {savingPreset === preset ? "..." : formatCurrency(preset, true)}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="sf-subcard flex items-center justify-between gap-2 px-3 py-2.5 text-xs">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Month-End Forecast
                  </p>
                  <p className="tabular-nums mt-0.5 truncate text-xs font-bold text-slate-800 dark:text-slate-200">
                    Projected: {formatCurrency(projectedSpend)}
                    {recurringCommitment > 0
                      ? ` • Bills: ${formatCurrency(recurringCommitment, true)}`
                      : ""}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                    isProjectedOver
                      ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/20 dark:bg-rose-950/50 dark:text-rose-300"
                      : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-950/50 dark:text-emerald-300"
                  }`}
                >
                  {isProjectedOver ? "Over Pace" : "On Track"}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <Link
            to="/budgets"
            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-slate-900 to-indigo-900 px-3 text-xs font-semibold text-white shadow-sm transition hover:from-slate-800 hover:to-indigo-800 dark:from-indigo-600 dark:to-indigo-500 dark:hover:from-indigo-500 dark:hover:to-indigo-400"
          >
            <PiggyBank size={14} />
            <span>Full Budget Analysis</span>
          </Link>

          <button
            type="button"
            onClick={() => setShowAnalysisModal(true)}
            title="Quick History Modal"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          >
            <Calendar size={15} />
          </button>
        </div>
      </section>

      <MonthlyBudgetModal
        isOpen={showAnalysisModal}
        onClose={() => setShowAnalysisModal(false)}
        onRefresh={refresh}
      />
    </>
  );
}
