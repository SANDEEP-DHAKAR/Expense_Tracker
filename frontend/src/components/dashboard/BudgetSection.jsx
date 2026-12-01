import { useState } from "react";
import { Link } from "react-router-dom";
import { Wallet, TrendingUp, Calendar, PiggyBank } from "lucide-react";
import { useDashboard } from "../../context/DashboardContextValue";
import BudgetProgress from "../BudgetProgress";
import MonthlyBudgetModal from "./MonthlyBudgetModal";

export default function BudgetSection() {
  const { summary, refresh } = useDashboard();
  const [showAnalysisModal, setShowAnalysisModal] = useState(false);

  const spent = Number(summary?.budget?.spent || 0);
  const total = Number(
    summary?.budget?.budget ||
      summary?.budget?.monthly_limit ||
      0
  );

  const percent =
    total > 0 ? Math.min(Math.round((spent / total) * 100), 100) : 0;

  return (
    <>
      <section className="sf-card flex h-full flex-col justify-between p-5">
        <div>
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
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
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                percent >= 100
                  ? "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                  : percent >= 80
                    ? "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                    : "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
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
        </div>

        <div className="mt-4 flex items-center gap-2">
          <Link
            to="/budgets"
            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            <PiggyBank size={14} />
            <span>Full Budget Analysis</span>
          </Link>

          <button
            type="button"
            onClick={() => setShowAnalysisModal(true)}
            title="Quick History Modal"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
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
