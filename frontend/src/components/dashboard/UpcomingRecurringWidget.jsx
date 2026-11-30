import { Link } from "react-router-dom";
import { ArrowRight, CalendarClock, Repeat, Zap } from "lucide-react";
import { useDashboard } from "../../context/DashboardContextValue";
import { formatCurrency, formatDate } from "../../utils/format";

export default function UpcomingRecurringWidget() {
  const { summary } = useDashboard();
  const recurring = summary?.recurring || {};
  const upcoming = recurring.upcoming || [];
  const monthlyCommitment = Number(recurring.summary?.monthly_commitment || 0);
  const dueCount = Number(recurring.summary?.due_count || 0);

  return (
    <section className="relative overflow-hidden rounded-[28px] border border-white/60 bg-white/80 p-5 shadow-[0_20px_60px_-20px_rgba(139,92,246,0.25)] backdrop-blur-2xl dark:border-slate-800/70 dark:bg-slate-900/85">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-lg shadow-violet-500/30">
            <Repeat size={18} />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Upcoming Bills
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {monthlyCommitment > 0
                ? `${formatCurrency(monthlyCommitment)}/mo commitment`
                : "Automate rent & subscriptions"}
            </p>
          </div>
        </div>

        {dueCount > 0 && (
          <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
            {dueCount} Due
          </span>
        )}
      </div>

      {upcoming.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-violet-200/70 bg-violet-50/30 p-4 text-center dark:border-violet-900/30 dark:bg-violet-950/10">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
            No active recurring bills yet. Add Rent, WiFi, or EMIs to auto-track them.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {upcoming.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white/75 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/50"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {item.title}
                  </p>
                  {item.auto_log && (
                    <Zap
                      size={11}
                      className="shrink-0 text-violet-500"
                      title="Auto-Log Enabled"
                    />
                  )}
                </div>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <CalendarClock size={11} />
                  {item.is_overdue
                    ? "Overdue"
                    : item.days_until_due === 0
                      ? "Due Today"
                      : formatDate(item.next_due_date)}
                </p>
              </div>

              <span className="shrink-0 text-sm font-bold text-slate-900 dark:text-white">
                {formatCurrency(item.amount)}
              </span>
            </div>
          ))}
        </div>
      )}

      <Link
        to="/recurring"
        className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-violet-500 to-indigo-600 py-2.5 text-xs font-bold text-white shadow-md shadow-violet-500/20 transition hover:scale-[1.01]"
      >
        <span>Manage Recurring Bills</span>
        <ArrowRight size={14} />
      </Link>
    </section>
  );
}
