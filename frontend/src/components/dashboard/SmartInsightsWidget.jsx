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
    <section className="relative overflow-hidden rounded-[28px] border border-white/60 bg-white/80 p-5 shadow-[0_20px_60px_-20px_rgba(245,158,11,0.22)] backdrop-blur-2xl dark:border-slate-800/70 dark:bg-slate-900/85">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg shadow-amber-500/30">
            <Lightbulb size={18} />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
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
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
            <Sparkles size={11} />
            {health.score}/100
          </span>
        )}
      </div>

      {insightsData && (
        <div className="mb-3 grid grid-cols-2 gap-2 rounded-2xl border border-slate-100 bg-slate-50/80 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/50">
          <div>
            <span className="text-[10px] font-bold uppercase text-slate-400">
              Burn Rate
            </span>
            <p className="font-bold text-slate-900 dark:text-white">
              {formatCurrency(overview.avg_daily_spend)}/day
            </p>
          </div>
          <div className="text-right">
            <span className="text-[10px] font-bold uppercase text-slate-400">
              Month Forecast
            </span>
            <p className="font-bold text-slate-900 dark:text-white">
              {formatCurrency(overview.projected_spend)}
            </p>
          </div>
        </div>
      )}

      {topInsights.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-amber-200/70 bg-amber-50/30 p-4 text-center dark:border-amber-900/30 dark:bg-amber-950/10">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Keep logging transactions to unlock personalized spending forecasts &amp; anomaly alerts.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {topInsights.slice(0, 2).map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-slate-100 bg-white/75 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/50"
            >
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

      <Link
        to="/insights"
        className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 py-2.5 text-xs font-bold text-white shadow-md shadow-amber-500/20 transition hover:scale-[1.01]"
      >
        <span>Explore Full Analytics</span>
        <ArrowRight size={14} />
      </Link>
    </section>
  );
}
