import { Link } from "react-router-dom";
import { ArrowRight, Target } from "lucide-react";
import { useDashboard } from "../../context/DashboardContextValue";
import { formatCurrency } from "../../utils/format";

export default function GoalsSnapshotWidget() {
  const { summary } = useDashboard();
  const goalsData = summary?.goals || {};
  const goals = goalsData.items || [];
  const goalSummary = goalsData.summary || {};

  return (
    <section className="sf-card flex h-full flex-col justify-between p-5">
      <div>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              <Target size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Savings Goals
              </h2>
              <p className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                {goalSummary.total_goals > 0
                  ? `${formatCurrency(goalSummary.total_saved)} saved (${goalSummary.overall_progress}%)`
                  : "Track milestones & targets"}
              </p>
            </div>
          </div>
        </div>

        {goals.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center dark:border-slate-800 dark:bg-slate-900/40">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              No active goals yet. Create an Emergency Fund, Gadget, or Trip target to stay motivated.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {goals.map((goal) => (
              <div key={goal.id} className="sf-subcard p-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-bold text-slate-900 dark:text-white">
                    {goal.title}
                  </span>
                  <span className="tabular-nums shrink-0 font-bold text-emerald-700 dark:text-emerald-400">
                    {goal.progress_percentage}%
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-emerald-600"
                    style={{ width: `${Math.min(goal.progress_percentage, 100)}%` }}
                  />
                </div>
                <div className="tabular-nums mt-1.5 flex justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <span>{formatCurrency(goal.saved_amount)}</span>
                  <span>Target: {formatCurrency(goal.target_amount)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Link
        to="/goals"
        className="mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-700 dark:hover:text-indigo-300"
      >
        <span>Manage Savings Goals</span>
        <ArrowRight size={13} />
      </Link>
    </section>
  );
}
