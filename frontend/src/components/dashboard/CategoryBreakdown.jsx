import { Link } from "react-router-dom";
import { ArrowRight, ChartPie } from "lucide-react";
import { useDashboard } from "../../context/DashboardContextValue";
import { formatCurrency } from "../../utils/format";

const CATEGORY_STYLES = [
  { bar: "bg-indigo-600", dot: "#4f46e5" },
  { bar: "bg-sky-600", dot: "#0284c7" },
  { bar: "bg-teal-600", dot: "#0d9488" },
  { bar: "bg-amber-500", dot: "#f59e0b" },
  { bar: "bg-rose-500", dot: "#f43f5e" },
  { bar: "bg-slate-600", dot: "#475569" },
];

export default function CategoryBreakdown() {
  const { summary } = useDashboard();
  const data = summary?.category_breakdown || [];
  const total = data.reduce((sum, item) => sum + Number(item.total || 0), 0);

  return (
    <section className="sf-card sf-card-hover relative flex h-full flex-col justify-between overflow-hidden p-5">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-slate-800 via-indigo-600 to-sky-500 opacity-85" />

      <div>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-100/90 text-slate-700 shadow-sm dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-200">
              <ChartPie size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Top Categories
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {data.length} categories tracked
              </p>
            </div>
          </div>

          {total > 0 && (
            <span className="tabular-nums rounded-full border border-slate-200/80 bg-slate-50 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-200">
              {formatCurrency(total, true)}
            </span>
          )}
        </div>

        {data.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center dark:border-slate-800 dark:bg-slate-900/40">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Start recording expenses to see category analytics.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {data.slice(0, 4).map((item, index) => {
              const amount = Number(item.total || 0);
              const percent = total > 0 ? Math.round((amount / total) * 100) : 0;
              const style = CATEGORY_STYLES[index % CATEGORY_STYLES.length];

              return (
                <div key={item.name} className="sf-metric-tile p-3">
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-extrabold text-white"
                        style={{ backgroundColor: style.dot }}
                      >
                        #{index + 1}
                      </span>
                      <span className="truncate font-semibold text-slate-900 dark:text-white">
                        {item.name}
                      </span>
                      <span className="tabular-nums rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {percent}%
                      </span>
                    </div>

                    <span className="tabular-nums shrink-0 font-bold text-slate-900 dark:text-white">
                      {formatCurrency(amount)}
                    </span>
                  </div>

                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full ${style.bar} transition-all duration-500`}
                      style={{ width: `${Math.max(percent, 4)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Link
        to="/categories"
        className="mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50/70 hover:text-indigo-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-700 dark:hover:text-indigo-300"
      >
        <span>Manage Categories</span>
        <ArrowRight size={13} />
      </Link>
    </section>
  );
}
