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
    <section className="sf-card sf-card-hover relative flex h-full flex-col justify-between overflow-hidden p-5">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-indigo-600 via-violet-500 to-amber-500 opacity-85" />

      <div>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-200/80 bg-indigo-50/90 text-indigo-700 shadow-sm dark:border-indigo-500/20 dark:bg-indigo-950/60 dark:text-indigo-300">
              <Repeat size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Upcoming Bills
              </h2>
              <p className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                {monthlyCommitment > 0
                  ? `${formatCurrency(monthlyCommitment)}/mo commitment`
                  : "Automate rent & subscriptions"}
              </p>
            </div>
          </div>

          {dueCount > 0 && (
            <span className="rounded-full border border-amber-200/80 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:border-amber-500/20 dark:bg-amber-950/60 dark:text-amber-300">
              {dueCount} Due
            </span>
          )}
        </div>

        {upcoming.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center dark:border-slate-800 dark:bg-slate-900/40">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              No active recurring bills yet. Add Rent, WiFi, or EMIs to auto-track them.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {upcoming.map((item) => {
              const dueLabel = item.is_overdue
                ? "Overdue"
                : item.days_until_due === 0
                  ? "Due Today"
                  : item.days_until_due > 0 && item.days_until_due <= 7
                    ? `In ${item.days_until_due}d`
                    : formatDate(item.next_due_date);

              const badgeStyle = item.is_overdue
                ? "border-rose-200/80 bg-rose-50 text-rose-700 dark:border-rose-500/20 dark:bg-rose-950/50 dark:text-rose-300"
                : item.days_until_due === 0
                  ? "border-amber-200/80 bg-amber-50 text-amber-800 dark:border-amber-500/20 dark:bg-amber-950/50 dark:text-amber-300"
                  : "border-slate-200/80 bg-slate-100/80 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300";

              return (
                <div
                  key={item.id}
                  className="sf-metric-tile flex items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {item.title}
                      </p>
                      {item.auto_log && (
                        <span
                          title="Auto-Log Enabled"
                          className="inline-flex items-center gap-0.5 rounded-md border border-indigo-200/75 bg-indigo-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-indigo-700 dark:border-indigo-500/20 dark:bg-indigo-950/60 dark:text-indigo-300"
                        >
                          <Zap size={9} />
                          Auto
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${badgeStyle}`}
                      >
                        <CalendarClock size={10} />
                        {dueLabel}
                      </span>
                    </div>
                  </div>

                  <span className="tabular-nums shrink-0 text-sm font-extrabold text-slate-900 dark:text-white">
                    {formatCurrency(item.amount)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Link
        to="/recurring"
        className="mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50/70 hover:text-indigo-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-700 dark:hover:text-indigo-300"
      >
        <span>Manage Recurring Bills</span>
        <ArrowRight size={13} />
      </Link>
    </section>
  );
}
