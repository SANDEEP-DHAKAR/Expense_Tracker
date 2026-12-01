import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Flame,
  Gauge,
  Info,
  Lightbulb,
  RotateCcw,
  ShieldAlert,
  TrendingUp,
  WalletCards,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import toast from "react-hot-toast";

import AppShell from "../components/AppShell";
import CalendarHeatmap from "../components/insights/CalendarHeatmap";
import MonthlyPdfButton from "../components/MonthlyPdfButton";
import { PageHeader, controlClass } from "../components/ui/Primitives";
import { PanelSkeleton } from "../components/ui/Skeleton";
import { getCalendarHeatmap, getInsights } from "../api/insights";
import { formatCurrency } from "../utils/format";

const WALLET_COLORS = ["#10b981", "#06b6d4", "#8b5cf6", "#f59e0b", "#f43f5e", "#3b82f6"];

const SEVERITY_STYLES = {
  danger: {
    box: "border-rose-200/80 bg-rose-50/70 dark:border-rose-900/40 dark:bg-rose-950/25",
    badge: "bg-rose-600 text-white",
    iconColor: "text-rose-600 dark:text-rose-400",
    Icon: ShieldAlert,
  },
  warning: {
    box: "border-amber-200/80 bg-amber-50/70 dark:border-amber-900/40 dark:bg-amber-950/25",
    badge: "bg-amber-600 text-white",
    iconColor: "text-amber-600 dark:text-amber-400",
    Icon: AlertTriangle,
  },
  success: {
    box: "border-emerald-200/80 bg-emerald-50/70 dark:border-emerald-900/40 dark:bg-emerald-950/25",
    badge: "bg-emerald-600 text-white",
    iconColor: "text-emerald-600 dark:text-emerald-400",
    Icon: CheckCircle2,
  },
  info: {
    box: "border-cyan-200/80 bg-cyan-50/70 dark:border-cyan-900/40 dark:bg-cyan-950/25",
    badge: "bg-cyan-600 text-white",
    iconColor: "text-cyan-600 dark:text-cyan-400",
    Icon: Info,
  },
};

function SimpleTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="rounded-2xl border border-emerald-200/80 bg-white/95 px-4 py-3 text-xs shadow-lg backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
      <p className="mb-1.5 font-bold text-slate-500 dark:text-slate-400">
        {label || payload[0]?.name}
      </p>
      {payload.map((entry) => (
        <div key={entry.dataKey || entry.name} className="flex items-center justify-between gap-4">
          <span className="font-medium text-slate-600 dark:text-slate-300">
            {entry.name}:
          </span>
          <span className="font-black text-slate-900 dark:text-white">
            {formatCurrency(entry.value)}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function Insights() {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [data, setData] = useState(null);
  const [calendarData, setCalendarData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadInsights = useCallback(async (targetMonth) => {
    try {
      setLoading(true);
      const [insightsRes, calRes] = await Promise.all([
        getInsights(targetMonth),
        getCalendarHeatmap(targetMonth).catch(() => ({ data: { data: null } })),
      ]);
      setData(insightsRes?.data?.data || null);
      setCalendarData(calRes?.data?.data || null);
    } catch (err) {
      console.error("LOAD INSIGHTS ERROR:", err);
      toast.error(err?.response?.data?.message || "Failed to load insights");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInsights(month);
  }, [month, loadInsights]);

  const overview = data?.overview || {};
  const health = data?.health || { score: 0, grade: "Good", pillars: [] };
  const weekdayPattern = data?.weekday_pattern || [];
  const categoryComparison = (data?.category_comparison || []).slice(0, 8);
  const paymentModes = data?.payment_modes || [];
  const insights = data?.insights || [];

  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (Math.min(health.score || 0, 100) / 100) * ringCircumference;

  return (
    <AppShell>
      {/* BACKGROUND GLOW */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute left-[-120px] top-[-120px] h-[320px] w-[320px] rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="absolute bottom-[-150px] right-[-120px] h-[320px] w-[320px] rounded-full bg-cyan-400/10 blur-3xl" />
      </div>

      <div className="relative z-10 space-y-6">
        <PageHeader
          eyebrow="Smart Financial Intelligence"
          title="Spending Insights & Forecasts"
          description="Understand your burn rate, month-end spending projection, category spikes, weekday habits, and overall financial health score."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className={`h-10 rounded-xl ${controlClass}`}
              />
              <MonthlyPdfButton
                month={month}
                label="PDF Statement"
                compact
              />
              <button
                type="button"
                onClick={() => loadInsights(month)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 text-xs font-bold text-emerald-800 shadow-sm transition hover:bg-emerald-100 dark:border-emerald-900/40 dark:bg-emerald-950/40 dark:text-emerald-300"
              >
                <RotateCcw size={14} />
                Refresh
              </button>
            </div>
          }
        />

        {loading ? (
          <div className="space-y-6">
            <div className="rounded-[30px] border border-white/20 bg-white/75 p-6 backdrop-blur dark:border-slate-800 dark:bg-slate-900/80">
              <PanelSkeleton rows={5} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="rounded-[26px] border border-white/20 bg-white/75 p-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/80"
                >
                  <PanelSkeleton rows={2} />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <>
            {/* FINANCIAL HEALTH SCORE HERO */}
            <section className="relative overflow-hidden rounded-[30px] border border-emerald-100/80 bg-white/85 p-6 shadow-[0_20px_80px_rgba(16,185,129,0.08)] backdrop-blur-2xl dark:border-emerald-900/30 dark:bg-slate-900/85">
              <div className="grid items-center gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
                {/* RADIAL SCORE GAUGE */}
                <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-100 bg-slate-50/80 p-5 text-center dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="relative flex h-32 w-32 items-center justify-center">
                    <svg className="h-32 w-32 -rotate-90" viewBox="0 0 112 112">
                      <circle
                        cx="56"
                        cy="56"
                        r={ringRadius}
                        stroke="currentColor"
                        strokeWidth="10"
                        fill="transparent"
                        className="text-slate-200 dark:text-slate-800"
                      />
                      <circle
                        cx="56"
                        cy="56"
                        r={ringRadius}
                        stroke="currentColor"
                        strokeWidth="10"
                        strokeLinecap="round"
                        fill="transparent"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                        className={
                          health.score >= 85
                            ? "text-emerald-500"
                            : health.score >= 65
                              ? "text-cyan-500"
                              : health.score >= 45
                                ? "text-amber-500"
                                : "text-rose-500"
                        }
                      />
                    </svg>
                    <div className="absolute flex flex-col items-center">
                      <span className="text-3xl font-black text-slate-900 dark:text-white">
                        {health.score}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        / 100
                      </span>
                    </div>
                  </div>
                  <span
                    className={`mt-3 rounded-full px-3 py-1 text-xs font-bold ${
                      health.score >= 85
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                        : health.score >= 65
                          ? "bg-cyan-100 text-cyan-700 dark:bg-cyan-950/50 dark:text-cyan-300"
                          : health.score >= 45
                            ? "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                            : "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                    }`}
                  >
                    {health.grade} Health
                  </span>
                </div>

                {/* 4 PILLARS BREAKDOWN */}
                <div className="space-y-4">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                      Financial Health Breakdown
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
                      Scored across savings rate, budget adherence, fixed recurring load, and goal momentum.
                    </p>
                  </div>

                  <div className="grid gap-3.5 sm:grid-cols-2">
                    {(health.pillars || []).map((pillar) => {
                      const pct = Math.round((pillar.score / pillar.max) * 100);
                      return (
                        <div
                          key={pillar.key}
                          className="rounded-2xl border border-slate-200/70 bg-white/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/50"
                        >
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span className="text-slate-700 dark:text-slate-300">
                              {pillar.label}
                            </span>
                            <span className="text-slate-900 dark:text-white">
                              {pillar.score} / {pillar.max}
                            </span>
                          </div>
                          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div
                              className={`h-full rounded-full ${
                                pct >= 80
                                  ? "bg-emerald-500"
                                  : pct >= 55
                                    ? "bg-cyan-500"
                                    : "bg-amber-500"
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            {/* 4 KEY FORECAST & HABIT CARDS */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-[26px] border border-emerald-100/80 bg-white/80 p-5 shadow-sm backdrop-blur-2xl dark:border-emerald-900/30 dark:bg-slate-900/80">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Daily Burn Rate
                  </p>
                  <Flame size={18} className="text-emerald-500" />
                </div>
                <h3 className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
                  {formatCurrency(overview.avg_daily_spend)}
                  <span className="text-xs font-semibold text-slate-400">/day</span>
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {overview.tx_count} txns • Avg ticket{" "}
                  {formatCurrency(overview.avg_tx_amount)}
                </p>
              </div>

              <div className="rounded-[26px] border border-cyan-100/80 bg-white/80 p-5 shadow-sm backdrop-blur-2xl dark:border-cyan-900/30 dark:bg-slate-900/80">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Month-End Forecast
                  </p>
                  <TrendingUp size={18} className="text-cyan-500" />
                </div>
                <h3 className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
                  {formatCurrency(overview.projected_spend)}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Includes {formatCurrency(overview.upcoming_recurring_this_month)} due bills
                </p>
              </div>

              <div className="rounded-[26px] border border-violet-100/80 bg-white/80 p-5 shadow-sm backdrop-blur-2xl dark:border-violet-900/30 dark:bg-slate-900/80">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {overview.recommended_daily_cap !== null
                      ? "Safe Daily Cap"
                      : "MoM Spend Shift"}
                  </p>
                  <Gauge size={18} className="text-violet-500" />
                </div>
                {overview.recommended_daily_cap !== null ? (
                  <>
                    <h3 className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
                      {formatCurrency(overview.recommended_daily_cap)}
                      <span className="text-xs font-semibold text-slate-400">/day</span>
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      For {overview.days_remaining} remaining days in budget
                    </p>
                  </>
                ) : (
                  <>
                    <h3 className="mt-2 flex items-center gap-1.5 text-2xl font-black text-slate-900 dark:text-white">
                      {overview.spend_delta_pct !== null ? (
                        <>
                          {overview.spend_delta >= 0 ? (
                            <ArrowUpRight size={20} className="text-rose-500" />
                          ) : (
                            <ArrowDownRight size={20} className="text-emerald-500" />
                          )}
                          {Math.abs(overview.spend_delta_pct)}%
                        </>
                      ) : (
                        "First Month"
                      )}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      vs {formatCurrency(overview.prev_spend)} last month
                    </p>
                  </>
                )}
              </div>

              <div className="rounded-[26px] border border-amber-100/80 bg-white/80 p-5 shadow-sm backdrop-blur-2xl dark:border-amber-900/30 dark:bg-slate-900/80">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Peak Spending Day
                  </p>
                  <CalendarDays size={18} className="text-amber-500" />
                </div>
                <h3 className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
                  {overview.peak_day ? overview.peak_day.day : "No Data"}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {overview.peak_day
                    ? `${formatCurrency(overview.peak_day.total)} • ${overview.weekend_share_pct}% weekend share`
                    : "Add expenses to analyze habits"}
                </p>
              </div>
            </div>

            {/* ACTIONABLE INSIGHTS FEED */}
            <section className="rounded-[30px] border border-emerald-100/70 bg-white/85 p-5 shadow-sm backdrop-blur-2xl sm:p-6 dark:border-slate-800 dark:bg-slate-900/85">
              <div className="mb-4 flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-md">
                  <Lightbulb size={18} />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Actionable Financial Insights
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Automated observations based on your budgets, trends, and cashflow
                  </p>
                </div>
              </div>

              {insights.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-800">
                  Record a few expenses, incomes, and budgets for {month} to unlock personalized insights.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {insights.map((item) => {
                    const style = SEVERITY_STYLES[item.severity] || SEVERITY_STYLES.info;
                    const Icon = style.Icon;
                    return (
                      <div
                        key={item.id}
                        className={`flex items-start justify-between gap-3 rounded-2xl border p-4 ${style.box}`}
                      >
                        <div className="flex items-start gap-3">
                          <Icon size={18} className={`mt-0.5 shrink-0 ${style.iconColor}`} />
                          <div>
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                              {item.title}
                            </h3>
                            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                              {item.description}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${style.badge}`}
                        >
                          {item.metric}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* DAILY SPENDING CALENDAR HEATMAP */}
            <CalendarHeatmap calendarData={calendarData} />

            {/* CHARTS GRID */}
            <div className="grid gap-6 lg:grid-cols-2">
              {/* 1. DAY OF WEEK SPENDING PATTERN */}
              <section className="rounded-[30px] border border-emerald-100/70 bg-white/85 p-5 shadow-sm backdrop-blur-2xl sm:p-6 dark:border-slate-800 dark:bg-slate-900/85">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      Day-of-Week Pattern
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Weekday: {formatCurrency(overview.weekday_spend)} • Weekend:{" "}
                      {formatCurrency(overview.weekend_spend)}
                    </p>
                  </div>
                  <Activity size={18} className="text-emerald-500" />
                </div>

                <div className="h-[270px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={weekdayPattern} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                      <CartesianGrid stroke="rgba(148,163,184,0.15)" strokeDasharray="4 4" vertical={false} />
                      <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#64748b", fontSize: 12, fontWeight: 600 }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fill: "#64748b", fontSize: 12 }} tickFormatter={(v) => formatCurrency(v, true)} />
                      <Tooltip content={<SimpleTooltip />} />
                      <Bar dataKey="total" name="Spent" radius={[8, 8, 0, 0]} maxBarSize={36}>
                        {weekdayPattern.map((entry) => (
                          <Cell
                            key={entry.day}
                            fill={entry.is_weekend ? "#f59e0b" : "#10b981"}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>

              {/* 2. CATEGORY MOM COMPARISON */}
              <section className="rounded-[30px] border border-emerald-100/70 bg-white/85 p-5 shadow-sm backdrop-blur-2xl sm:p-6 dark:border-slate-800 dark:bg-slate-900/85">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      Category MoM Shift
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {data?.month} vs {data?.prev_month}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-xs font-semibold text-slate-500">
                    <span className="flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                      This Mo
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
                      Last Mo
                    </span>
                  </div>
                </div>

                {categoryComparison.length === 0 ? (
                  <div className="flex h-[270px] items-center justify-center text-xs text-slate-500">
                    No category data to compare yet.
                  </div>
                ) : (
                  <div className="h-[270px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={categoryComparison} margin={{ top: 10, right: 10, left: -15, bottom: 0 }} barGap={4}>
                        <CartesianGrid stroke="rgba(148,163,184,0.15)" strokeDasharray="4 4" vertical={false} />
                        <XAxis dataKey="category" axisLine={false} tickLine={false} tick={{ fill: "#64748b", fontSize: 11, fontWeight: 600 }} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fill: "#64748b", fontSize: 12 }} tickFormatter={(v) => formatCurrency(v, true)} />
                        <Tooltip content={<SimpleTooltip />} />
                        <Bar dataKey="current" name="This Month" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={24} />
                        <Bar dataKey="previous" name="Last Month" fill="#94a3b8" radius={[6, 6, 0, 0]} maxBarSize={24} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </section>
            </div>

            {/* PAYMENT MODES DISTRIBUTION */}
            <section className="rounded-[30px] border border-emerald-100/70 bg-white/85 p-5 shadow-sm backdrop-blur-2xl sm:p-6 dark:border-slate-800 dark:bg-slate-900/85">
              <div className="mb-4 flex items-center gap-2.5">
                <WalletCards size={20} className="text-cyan-500" />
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    Payment Mode Spend Distribution
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Where your money flowed from during {data?.month}
                  </p>
                </div>
              </div>

              {paymentModes.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">
                  No expenses recorded for {data?.month} yet.
                </p>
              ) : (
                <div className="grid items-center gap-6 md:grid-cols-[240px_minmax(0,1fr)]">
                  <div className="h-[210px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={paymentModes}
                          dataKey="total"
                          nameKey="name"
                          innerRadius={52}
                          outerRadius={82}
                          paddingAngle={4}
                        >
                          {paymentModes.map((pm, idx) => (
                            <Cell
                              key={pm.name}
                              fill={WALLET_COLORS[idx % WALLET_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip content={<SimpleTooltip />} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {paymentModes.map((pm, idx) => {
                      const pct =
                        overview.current_spend > 0
                          ? Math.round((pm.total / overview.current_spend) * 100)
                          : 0;
                      return (
                        <div
                          key={pm.name}
                          className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/50"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="h-3 w-3 shrink-0 rounded-full"
                              style={{
                                backgroundColor:
                                  WALLET_COLORS[idx % WALLET_COLORS.length],
                              }}
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                                {pm.name}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {pm.tx_count} transactions • {pct}%
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 text-sm font-black text-slate-900 dark:text-white">
                            {formatCurrency(pm.total)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
