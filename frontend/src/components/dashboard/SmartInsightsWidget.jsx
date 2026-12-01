import { Link } from "react-router-dom";
import { ArrowRight, Lightbulb, Sparkles } from "lucide-react";
import { useDashboard } from "../../context/DashboardContextValue";
import { formatCurrency } from "../../utils/format";

export default function SmartInsightsWidget() {
  const { summary } = useDashboard();
  const insightsData = summary?.insights;
  const health = insightsData?.health || { score: 0, grade: "Good" };
  const overview = insightsData?.overview || {};
  const topInsights = insightsData?.top_insights || [];
  const score = Math.min(Math.max(Number(health.score || 0), 0), 100);
  const ringOffset = 88 - (88 * score) / 100;

  return (
    <section className="sf-card sf-card-hover relative flex h-full flex-col justify-between overflow-hidden p-5">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-amber-500 via-indigo-600 to-slate-800 opacity-85" />

      <div>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-200/80 bg-amber-50/90 text-amber-700 shadow-sm dark:border-amber-500/20 dark:bg-amber-950/60 dark:text-amber-300">
              <Lightbulb size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Smart Insights
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {insightsData
                  ? `Health Grade: ${health.grade}`
                  : "Forecasts & spending habits"}
              </p>
            </div>
          </div>

          {insightsData && (
            <div className="flex items-center gap-2 rounded-full border border-amber-200/80 bg-amber-50/90 py-1 pl-1.5 pr-2.5 dark:border-amber-500/20 dark:bg-amber-950/60">
              <div className="relative flex h-6 w-6 items-center justify-center">
                <svg className="h-6 w-6 -rotate-90" viewBox="0 0 36 36">
                  <circle
                    cx="18"
                    cy="18"
                    r="14"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="4"
                    className="text-amber-200/70 dark:text-amber-900/60"
                  />
                  <circle
                    cx="18"
                    cy="18"
                    r="14"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="4"
                    strokeDasharray="88"
                    strokeDashoffset={ringOffset}
                    strokeLinecap="round"
                    className="text-amber-600 dark:text-amber-400"
                  />
                </svg>
                <Sparkles size={9} className="absolute text-amber-700 dark:text-amber-300" />
              </div>
              <span className="tabular-nums text-[11px] font-extrabold text-amber-800 dark:text-amber-200">
                {score}/100
              </span>
            </div>
          )}
        </div>

        {insightsData && (
          <div className="mb-3 grid grid-cols-2 gap-2.5 text-xs">
            <div className="sf-metric-tile">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Burn Rate
              </span>
              <p className="tabular-nums mt-0.5 text-sm font-extrabold text-slate-900 dark:text-white">
                {formatCurrency(overview.avg_daily_spend)}/day
              </p>
            </div>
            <div className="sf-metric-tile text-right">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Month Forecast
              </span>
              <p className="tabular-nums mt-0.5 text-sm font-extrabold text-indigo-700 dark:text-indigo-300">
                {formatCurrency(overview.projected_spend)}
              </p>
            </div>
          </div>
        )}

        {topInsights.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center dark:border-slate-800 dark:bg-slate-900/40">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Keep logging transactions to unlock personalized spending forecasts &amp; anomaly alerts.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {topInsights.slice(0, 2).map((item) => {
              const stripe =
                item.severity === "warning"
                  ? "border-l-amber-500"
                  : item.severity === "danger" || item.severity === "high"
                    ? "border-l-rose-500"
                    : item.severity === "positive"
                      ? "border-l-emerald-500"
                      : "border-l-indigo-500";
              return (
                <div
                  key={item.id}
                  className={`sf-subcard border-l-[3px] px-3.5 py-2.5 ${stripe}`}
                >
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {item.title}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Link
        to="/insights"
        className="mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50/70 hover:text-indigo-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-700 dark:hover:text-indigo-300"
      >
        <span>Explore Full Analytics</span>
        <ArrowRight size={13} />
      </Link>
    </section>
  );
}
