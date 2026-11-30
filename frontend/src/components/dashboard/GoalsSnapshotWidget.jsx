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
    <section className="relative overflow-hidden rounded-[28px] border border-white/60 bg-white/80 p-5 shadow-[0_20px_60px_-20px_rgba(16,185,129,0.25)] backdrop-blur-2xl dark:border-slate-800/70 dark:bg-slate-900/85">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-green-600 text-white shadow-lg shadow-emerald-500/30">
            <Target size={18} />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Savings Goals
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {goalSummary.total_goals > 0
                ? `${formatCurrency(goalSummary.total_saved)} saved (${goalSummary.overall_progress}%)`
                : "Track milestones & targets"}
            </p>
          </div>
        </div>
      </div>

      {goals.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-emerald-200/70 bg-emerald-50/30 p-4 text-center dark:border-emerald-900/30 dark:bg-emerald-950/10">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
            No active goals yet. Create an Emergency Fund, Gadget, or Trip target to stay motivated.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {goals.map((goal) => (
            <div
              key={goal.id}
              className="rounded-2xl border border-slate-100 bg-white/75 p-3 dark:border-slate-800 dark:bg-slate-950/50"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-bold text-slate-900 dark:text-white">
                  {goal.title}
                </span>
                <span className="shrink-0 font-bold text-emerald-600 dark:text-emerald-400">
                  {goal.progress_percentage}%
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-green-600"
                  style={{ width: `${Math.min(goal.progress_percentage, 100)}%` }}
                />
              </div>
              <div className="mt-1 flex justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <span>{formatCurrency(goal.saved_amount)}</span>
                <span>Target: {formatCurrency(goal.target_amount)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <Link
        to="/goals"
        className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-green-600 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-500/20 transition hover:scale-[1.01]"
      >
        <span>Manage Savings Goals</span>
        <ArrowRight size={14} />
      </Link>
    </section>
  );
}
