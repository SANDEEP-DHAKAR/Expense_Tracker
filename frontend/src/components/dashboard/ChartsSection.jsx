import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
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

import {
  Activity,
  ArrowLeftRight,
  BarChart3,
  Layers,
  TrendingUp,
  PieChart as PieIcon,
} from "lucide-react";

import { useDashboard } from "../../context/DashboardContextValue";
import { formatCurrency } from "../../utils/format";

const PALETTE = [
  { main: "#4f46e5", light: "#6366f1", dark: "#4338ca" }, // Indigo
  { main: "#0284c7", light: "#0ea5e9", dark: "#0369a1" }, // Sky
  { main: "#0d9488", light: "#14b8a6", dark: "#0f766e" }, // Teal
  { main: "#d97706", light: "#f59e0b", dark: "#b45309" }, // Amber
  { main: "#e11d48", light: "#f43f5e", dark: "#be123c" }, // Coral Rose
  { main: "#059669", light: "#10b981", dark: "#047857" }, // Emerald
  { main: "#7c3aed", light: "#8b5cf6", dark: "#6d28d9" }, // Violet
  { main: "#475569", light: "#64748b", dark: "#334155" }, // Slate
];

function formatMonthDisplay(monthStr) {
  if (!monthStr) return "";
  const parts = String(monthStr).split("-");
  if (parts.length === 2) {
    const year = parts[0];
    const month = parseInt(parts[1], 10) - 1;
    const d = new Date(year, month, 1);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
    }
  }
  return monthStr;
}

function CustomTooltip({ active, payload, label, isPercent = false }) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0];
  const value = item.value;
  const title = item.payload?.name || formatMonthDisplay(label || item.payload?.month);
  const color = item.color || item.payload?.fill || "#4f46e5";

  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 px-3.5 py-2.5 shadow-lg backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
      <div className="flex items-center gap-2">
        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: color }}
        />
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {title}
        </p>
      </div>

      <div className="mt-1 flex items-baseline gap-2">
        <p className="tabular-nums text-sm font-extrabold text-slate-900 dark:text-white">
          {formatCurrency(value)}
        </p>
        {isPercent && item.payload?.percent ? (
          <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
            ({item.payload.percent}%)
          </span>
        ) : null}
      </div>
    </div>
  );
}

function ComparisonTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  const currentData = payload[0]?.payload;
  const monthName = formatMonthDisplay(label || currentData?.month);
  const budget = Number(currentData?.budget || 0);
  const spent = Number(currentData?.total || 0);
  const diff = budget - spent;
  const isSaved = diff >= 0;

  return (
    <div className="min-w-[205px] rounded-xl border border-slate-200 bg-white/95 p-3.5 shadow-lg backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
      <div className="border-b border-slate-100 pb-2 dark:border-slate-800">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {monthName} Analysis
        </p>
      </div>

      <div className="mt-2.5 space-y-1.5 text-xs">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-400">
            <span className="h-2 w-2 rounded-full bg-slate-400" />
            Budget Target
          </span>
          <span className="tabular-nums font-bold text-slate-900 dark:text-white">
            {budget > 0 ? formatCurrency(budget) : "Not Set"}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-400">
            <span className="h-2 w-2 rounded-full bg-indigo-600" />
            Actual Spent
          </span>
          <span className="tabular-nums font-bold text-slate-900 dark:text-white">
            {formatCurrency(spent)}
          </span>
        </div>

        {budget > 0 && (
          <div className="mt-2 border-t border-dashed border-slate-200 pt-2 dark:border-slate-800">
            <div className="flex items-center justify-between font-bold">
              <span className={isSaved ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}>
                {isSaved ? "Saved" : "Over Budget"}
              </span>
              <span className={`tabular-nums ${isSaved ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                {isSaved ? `+${formatCurrency(diff)}` : `-${formatCurrency(Math.abs(diff))}`}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>Usage</span>
              <span className="tabular-nums">{Math.round((spent / budget) * 100)}%</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function CashflowTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  const currentData = payload[0]?.payload;
  const monthName = formatMonthDisplay(label || currentData?.month);
  const income = Number(currentData?.income || 0);
  const spent = Number(currentData?.total || 0);
  const net = income - spent;
  const isPositive = net >= 0;

  return (
    <div className="min-w-[205px] rounded-xl border border-slate-200 bg-white/95 p-3.5 shadow-lg backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
      <div className="border-b border-slate-100 pb-2 dark:border-slate-800">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {monthName} Cashflow
        </p>
      </div>

      <div className="mt-2.5 space-y-1.5 text-xs">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-400">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Income
          </span>
          <span className="tabular-nums font-bold text-slate-900 dark:text-white">
            {formatCurrency(income)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-400">
            <span className="h-2 w-2 rounded-full bg-rose-500" />
            Expenses
          </span>
          <span className="tabular-nums font-bold text-slate-900 dark:text-white">
            {formatCurrency(spent)}
          </span>
        </div>

        <div className="mt-2 border-t border-dashed border-slate-200 pt-2 dark:border-slate-800">
          <div className="flex items-center justify-between font-bold">
            <span className={isPositive ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}>
              Net Cashflow
            </span>
            <span className={`tabular-nums ${isPositive ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
              {isPositive ? `+${formatCurrency(net)}` : `-${formatCurrency(Math.abs(net))}`}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function EmptyChart({ icon, title, description }) {
  const IconComponent = icon;
  return (
    <div className="flex h-[300px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center dark:border-slate-800 dark:bg-slate-900/40">
      <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
        {IconComponent ? <IconComponent size={22} /> : null}
      </div>

      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
        {title}
      </h3>

      <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
        {description}
      </p>
    </div>
  );
}

export default function ChartsSection() {
  const { summary } = useDashboard();

  const [monthlyChartType, setMonthlyChartType] = useState("area");
  const [categoryChartType, setCategoryChartType] = useState("donut");

  const monthlyData = useMemo(() => {
    const raw = summary?.monthly_graph || [];
    return raw.map((item) => ({
      ...item,
      displayMonth: formatMonthDisplay(item.month),
      total: Number(item.total || 0),
      income: Number(item.income || 0),
      budget: Number(item.budget || 0),
      savings: Number(item.savings || 0),
      net_cashflow: Number(item.net_cashflow ?? Number(item.income || 0) - Number(item.total || 0)),
    }));
  }, [summary?.monthly_graph]);

  const monthlyStats = useMemo(() => {
    if (!monthlyData.length) return { total: 0, peakMonth: "", peakVal: 0, avg: 0 };
    const total = monthlyData.reduce((acc, d) => acc + d.total, 0);
    const avg = total / monthlyData.length;
    let peak = monthlyData[0];
    monthlyData.forEach((d) => {
      if (d.total > peak.total) peak = d;
    });
    return {
      total,
      avg,
      peakMonth: peak.displayMonth,
      peakVal: peak.total,
    };
  }, [monthlyData]);

  const categoryData = useMemo(() => {
    const raw = summary?.category_breakdown || [];
    const total = raw.reduce((acc, c) => acc + Number(c.total || 0), 0);
    return raw.map((item, idx) => {
      const amount = Number(item.total || 0);
      const percent = total > 0 ? Math.round((amount / total) * 100) : 0;
      const color = PALETTE[idx % PALETTE.length];
      return {
        ...item,
        total: amount,
        percent,
        color: color.main,
      };
    });
  }, [summary?.category_breakdown]);

  const totalCategorySpend = useMemo(() => {
    return categoryData.reduce((acc, c) => acc + c.total, 0);
  }, [categoryData]);

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-stretch">
      {/* 1. MONTHLY SPENDING TREND */}
      <section className="sf-card relative flex flex-col justify-between overflow-hidden p-5 sm:p-6 xl:col-span-7">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-indigo-600 via-sky-500 to-slate-800 opacity-85" />
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/80 bg-indigo-50/85 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-950/60 dark:text-indigo-300">
              <TrendingUp size={12} />
              Analytics
            </div>

            <h2 className="mt-1.5 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-xl">
              Monthly Trend
            </h2>

            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {monthlyChartType === "comparison"
                ? "Monthly budget targets vs actual spending"
                : monthlyChartType === "cashflow"
                  ? "Monthly income inflows vs total expenses"
                  : monthlyStats.peakMonth
                    ? `Peak: ${monthlyStats.peakMonth} (${formatCurrency(monthlyStats.peakVal)}) • Avg: ${formatCurrency(monthlyStats.avg)}/mo`
                    : "Visual timeline of your expenses"}
            </p>
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 self-start rounded-xl border border-slate-200/90 bg-slate-100/80 p-1 shadow-inner dark:border-slate-800 dark:bg-slate-900">
            {[
              { id: "area", label: "Area", icon: Activity },
              { id: "bar", label: "Bar", icon: BarChart3 },
              { id: "comparison", label: "Vs Budget", icon: Layers },
              { id: "cashflow", label: "Cashflow", icon: ArrowLeftRight },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = monthlyChartType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMonthlyChartType(tab.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-slate-900 text-white shadow-sm dark:bg-indigo-600"
                      : "text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-white"
                  }`}
                >
                  <Icon size={13} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {monthlyChartType === "comparison" && (
          <div className="mb-3 flex items-center justify-end gap-4 text-xs font-semibold">
            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
              <span>Budget Target</span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
              <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" />
              <span>Actual Spent</span>
            </div>
          </div>
        )}

        {monthlyChartType === "cashflow" && (
          <div className="mb-3 flex items-center justify-end gap-4 text-xs font-semibold">
            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              <span>Income</span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
              <span>Expenses</span>
            </div>
          </div>
        )}

        {monthlyData.length === 0 ? (
          <EmptyChart
            icon={TrendingUp}
            title="No monthly data yet"
            description="Your monthly spending graph will appear here once you record transactions."
          />
        ) : (
          <div className="sf-subcard h-[310px] w-full p-2.5 sm:p-3">
            <ResponsiveContainer width="100%" height="100%">
              {monthlyChartType === "area" ? (
                <AreaChart
                  data={monthlyData}
                  margin={{ top: 10, right: 10, left: -18, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="sfAreaGlow" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#4f46e5" stopOpacity={0.26} />
                      <stop offset="70%" stopColor="#6366f1" stopOpacity={0.07} />
                      <stop offset="100%" stopColor="#6366f1" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    stroke="rgba(148, 163, 184, 0.16)"
                    strokeDasharray="4 4"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="displayMonth"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#64748b", fontSize: 12, fontWeight: 600 }}
                  />

                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#64748b", fontSize: 12, fontWeight: 600 }}
                    tickFormatter={(val) => formatCurrency(val, true)}
                  />

                  <Tooltip content={<CustomTooltip />} />

                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke="#4f46e5"
                    strokeWidth={3}
                    fill="url(#sfAreaGlow)"
                    activeDot={{
                      r: 6,
                      stroke: "#ffffff",
                      strokeWidth: 2.5,
                      fill: "#4f46e5",
                    }}
                  />
                </AreaChart>
              ) : monthlyChartType === "bar" ? (
                <BarChart
                  data={monthlyData}
                  margin={{ top: 10, right: 10, left: -18, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="sfMonthlyBar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6366f1" />
                      <stop offset="100%" stopColor="#4338ca" />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    stroke="rgba(148, 163, 184, 0.16)"
                    strokeDasharray="4 4"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="displayMonth"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#64748b", fontSize: 12, fontWeight: 600 }}
                  />

                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#64748b", fontSize: 12, fontWeight: 600 }}
                    tickFormatter={(val) => formatCurrency(val, true)}
                  />

                  <Tooltip content={<CustomTooltip />} />

                  <Bar
                    dataKey="total"
                    fill="url(#sfMonthlyBar)"
                    radius={[8, 8, 0, 0]}
                    maxBarSize={44}
                  />
                </BarChart>
              ) : monthlyChartType === "cashflow" ? (
                <BarChart
                  data={monthlyData}
                  margin={{ top: 10, right: 10, left: -18, bottom: 0 }}
                  barGap={6}
                >
                  <defs>
                    <linearGradient id="sfIncomeBar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" />
                      <stop offset="100%" stopColor="#059669" />
                    </linearGradient>
                    <linearGradient id="sfExpenseBar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#fb7185" />
                      <stop offset="100%" stopColor="#e11d48" />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    stroke="rgba(148, 163, 184, 0.16)"
                    strokeDasharray="4 4"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="displayMonth"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#64748b", fontSize: 12, fontWeight: 600 }}
                  />

                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#64748b", fontSize: 12, fontWeight: 600 }}
                    tickFormatter={(val) => formatCurrency(val, true)}
                  />

                  <Tooltip content={<CashflowTooltip />} />

                  <Bar
                    name="Income"
                    dataKey="income"
                    fill="url(#sfIncomeBar)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={26}
                  />
                  <Bar
                    name="Expenses"
                    dataKey="total"
                    fill="url(#sfExpenseBar)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={26}
                  />
                </BarChart>
              ) : (
                <BarChart
                  data={monthlyData}
                  margin={{ top: 10, right: 10, left: -18, bottom: 0 }}
                  barGap={6}
                >
                  <defs>
                    <linearGradient id="sfBudgetBar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#94a3b8" />
                      <stop offset="100%" stopColor="#64748b" />
                    </linearGradient>
                    <linearGradient id="sfSpentBar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6366f1" />
                      <stop offset="100%" stopColor="#4338ca" />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    stroke="rgba(148, 163, 184, 0.16)"
                    strokeDasharray="4 4"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="displayMonth"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#64748b", fontSize: 12, fontWeight: 600 }}
                  />

                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#64748b", fontSize: 12, fontWeight: 600 }}
                    tickFormatter={(val) => formatCurrency(val, true)}
                  />

                  <Tooltip content={<ComparisonTooltip />} />

                  <Bar
                    name="Budget Target"
                    dataKey="budget"
                    fill="url(#sfBudgetBar)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={26}
                  />
                  <Bar
                    name="Actual Spent"
                    dataKey="total"
                    fill="url(#sfSpentBar)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={26}
                  />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* 2. CATEGORY DISTRIBUTION */}
      <section className="sf-card relative flex flex-col justify-between overflow-hidden p-5 sm:p-6 xl:col-span-5">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-slate-800 via-indigo-600 to-teal-500 opacity-85" />
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-slate-100/90 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-300">
              <PieIcon size={12} />
              Distribution
            </div>

            <h2 className="mt-1.5 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-xl">
              Category Spend
            </h2>

            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {categoryData.length > 0
                ? `${categoryData.length} categories • Total: ${formatCurrency(totalCategorySpend)}`
                : "Understand where your money goes"}
            </p>
          </div>

          <div className="inline-flex items-center gap-1 self-start rounded-xl border border-slate-200/90 bg-slate-100/80 p-1 shadow-inner dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setCategoryChartType("donut")}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                categoryChartType === "donut"
                  ? "bg-slate-900 text-white shadow-sm dark:bg-indigo-600"
                  : "text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-white"
              }`}
            >
              <PieIcon size={13} />
              Donut
            </button>

            <button
              type="button"
              onClick={() => setCategoryChartType("bar")}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                categoryChartType === "bar"
                  ? "bg-slate-900 text-white shadow-sm dark:bg-indigo-600"
                  : "text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-white"
              }`}
            >
              <BarChart3 size={13} />
              Bar
            </button>
          </div>
        </div>

        {categoryData.length === 0 ? (
          <EmptyChart
            icon={BarChart3}
            title="No category insights yet"
            description="Category distribution will display here once you add categorized expenses."
          />
        ) : (
          <div className="sf-subcard flex flex-1 flex-col justify-center p-3">
            {categoryChartType === "donut" ? (
              <div className="w-full">
                <div className="relative h-[215px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Tooltip content={<CustomTooltip isPercent />} />
                      <Pie
                        data={categoryData}
                        dataKey="total"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={62}
                        outerRadius={90}
                        paddingAngle={3}
                        cornerRadius={5}
                      >
                        {categoryData.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={entry.color}
                            className="transition-opacity duration-200 hover:opacity-85"
                          />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>

                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Total Spend
                    </span>
                    <span className="tabular-nums mt-0.5 text-lg font-extrabold text-slate-900 dark:text-white">
                      {formatCurrency(totalCategorySpend, true)}
                    </span>
                  </div>
                </div>

                <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                  {categoryData.slice(0, 6).map((item) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between gap-1.5 rounded-lg border border-slate-200/80 bg-white/90 px-2.5 py-1.5 text-[11px] font-semibold shadow-sm dark:border-slate-800 dark:bg-slate-900/90"
                    >
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="truncate text-slate-700 dark:text-slate-300">
                          {item.name}
                        </span>
                      </div>
                      <span className="tabular-nums shrink-0 font-bold text-slate-900 dark:text-white">
                        {item.percent}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="h-[290px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={categoryData}
                    margin={{ top: 10, right: 10, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid
                      stroke="rgba(148, 163, 184, 0.16)"
                      strokeDasharray="4 4"
                      vertical={false}
                    />

                    <XAxis
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#64748b", fontSize: 12, fontWeight: 600 }}
                    />

                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#64748b", fontSize: 12, fontWeight: 600 }}
                      tickFormatter={(val) => formatCurrency(val, true)}
                    />

                    <Tooltip content={<CustomTooltip isPercent />} />

                    <Bar
                      dataKey="total"
                      radius={[8, 8, 0, 0]}
                      maxBarSize={44}
                    >
                      {categoryData.map((entry, index) => (
                        <Cell
                          key={`bar-${index}`}
                          fill={entry.color}
                          className="transition-opacity duration-200 hover:opacity-85"
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
