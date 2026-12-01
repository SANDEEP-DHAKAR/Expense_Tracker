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

  return (
    <section className="sf-card flex h-full flex-col justify-between p-5">
      <div>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
              <Lightbulb size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Smart Insights
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {insightsData
                  ? `Health Score: ${health.score}/100 (${health.grade})`
                  : "Forecasts & spending habits"}
              </p>
            </div>
          </div>

          {insightsData && (
            <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
              <Sparkles size={11} />
              {health.score}/100
            </span>
          )}
        </div>

        {insightsData && (
          <div className="sf-subcard mb-3 grid grid-cols-2 gap-3 p-3 text-xs">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Burn Rate
              </span>
              <p className="tabular-nums mt-0.5 font-bold text-slate-900 dark:text-white">
                {formatCurrency(overview.avg_daily_spend)}/day
              </p>
            </div>
            <div className="text-right">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Month Forecast
              </span>
              <p className="tabular-nums mt-0.5 font-bold text-slate-900 dark:text-white">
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
            {topInsights.slice(0, 2).map((item) => (
              <div key={item.id} className="sf-subcard px-3.5 py-2.5">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  {item.title}
                </p>
                <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      <Link
        to="/insights"
        className="mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-700 dark:hover:text-indigo-300"
      >
        <span>Explore Full Analytics</span>
        <ArrowRight size={13} />
      </Link>
    </section>
  );
}
