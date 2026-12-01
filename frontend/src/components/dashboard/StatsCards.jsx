import {
  AlertTriangle,
  Banknote,
  CalendarDays,
  Gauge,
  PiggyBank,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

import { useDashboard } from "../../context/DashboardContextValue";
import { formatCurrency } from "../../utils/format";

export default function StatsCards() {
  const { summary } = useDashboard();

  const totalSpend = Number(summary?.summary?.total_expense || 0);
  const monthlySpend = Number(summary?.summary?.monthly_expense || 0);
  const totalIncome = Number(summary?.summary?.total_income || 0);
  const monthlyIncome = Number(summary?.summary?.monthly_income || 0);
  const netBalance = Number(
    summary?.summary?.net_balance ?? totalIncome - totalSpend
  );
  const monthlyNetCashflow = Number(
    summary?.summary?.monthly_net_cashflow ?? monthlyIncome - monthlySpend
  );
  const savingsRate =
    monthlyIncome > 0
      ? Math.round(((monthlyIncome - monthlySpend) / monthlyIncome) * 100)
      : null;

  const budgetLimit = Number(
    summary?.budget?.budget || summary?.budget?.monthly_limit || 0
  );
  const spentInBudget = Number(summary?.budget?.spent || 0);
  const remaining = Number(
    summary?.budget?.remaining ?? (budgetLimit > 0 ? budgetLimit - monthlySpend : 0)
  );
  const budgetUsed = Math.round(Number(summary?.budget?.used_percentage || 0));

  const isOverbudget = budgetLimit > 0 && monthlySpend > budgetLimit;
  const isNearLimit = budgetLimit > 0 && budgetUsed >= 80 && !isOverbudget;
  const hasIncome = totalIncome > 0 || monthlyIncome > 0;

  const cards = [
    // 1. THIS MONTH INCOME (Semantic Emerald)
    {
      id: "monthly-income",
      eyebrow: "This Month Income",
      value: formatCurrency(monthlyIncome),
      subtitle: `All-time income: ${formatCurrency(totalIncome)}`,
      icon: Banknote,
      accentBar: "from-emerald-500 to-teal-500",
      washBg: "from-emerald-500/[0.06]",
      iconBg:
        "border border-emerald-200/75 bg-emerald-50/90 text-emerald-700 shadow-sm dark:border-emerald-500/20 dark:bg-emerald-950/60 dark:text-emerald-300",
      badge:
        savingsRate !== null ? (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              savingsRate >= 0
                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                : "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
            }`}
          >
            {savingsRate >= 0 ? (
              <>
                <TrendingUp size={11} />
                {savingsRate}% Saved
              </>
            ) : (
              <>
                <TrendingDown size={11} />
                Deficit
              </>
            )}
          </span>
        ) : (
          <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            Inflow
          </span>
        ),
    },

    // 2. THIS MONTH SPENT (Semantic Rose/Slate)
    {
      id: "this-month",
      eyebrow: "This Month Spent",
      value: formatCurrency(monthlySpend),
      subtitle:
        budgetLimit > 0
          ? `Budget: ${formatCurrency(budgetLimit)} • Lifetime: ${formatCurrency(totalSpend)}`
          : `All-time spend: ${formatCurrency(totalSpend)}`,
      icon: CalendarDays,
      accentBar: "from-rose-500 to-orange-500",
      washBg: "from-rose-500/[0.06]",
      iconBg:
        "border border-rose-200/75 bg-rose-50/90 text-rose-600 shadow-sm dark:border-rose-500/20 dark:bg-rose-950/60 dark:text-rose-300",
      badge:
        budgetLimit > 0 ? (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              isOverbudget
                ? "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                : isNearLimit
                  ? "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                  : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
            }`}
          >
            {isOverbudget ? (
              <>
                <TrendingDown size={11} />
                Exceeded
              </>
            ) : (
              <>
                <TrendingUp size={11} />
                {budgetUsed}% Used
              </>
            )}
          </span>
        ) : (
          <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            Outflow
          </span>
        ),
    },

    // 3. NET BALANCE (Executive Indigo)
    {
      id: "net-cashflow",
      eyebrow: hasIncome ? "Net Balance (Cashflow)" : "Monthly Savings",
      value: hasIncome
        ? netBalance >= 0
          ? `+${formatCurrency(netBalance)}`
          : `-${formatCurrency(Math.abs(netBalance))}`
        : budgetLimit > 0
          ? remaining >= 0
            ? `+${formatCurrency(remaining)}`
            : `-${formatCurrency(Math.abs(remaining))}`
          : "Plan Budget",
      subtitle: hasIncome
        ? `This month: ${monthlyNetCashflow >= 0 ? "+" : "-"}${formatCurrency(Math.abs(monthlyNetCashflow))}`
        : budgetLimit > 0
          ? remaining >= 0
            ? "Saved from monthly limit"
            : "Spent over target limit"
          : "Set a budget or record income",
      icon: PiggyBank,
      accentBar: "from-indigo-600 to-blue-600",
      washBg: "from-indigo-500/[0.07]",
      iconBg:
        "border border-indigo-200/75 bg-indigo-50/90 text-indigo-700 shadow-sm dark:border-indigo-500/20 dark:bg-indigo-950/60 dark:text-indigo-300",
      badge: hasIncome ? (
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
            netBalance >= 0
              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
              : "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
          }`}
        >
          {netBalance >= 0 ? (
            <>
              <TrendingUp size={11} />
              Surplus
            </>
          ) : (
            <>
              <TrendingDown size={11} />
              Negative
            </>
          )}
        </span>
      ) : budgetLimit > 0 ? (
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
            remaining >= 0
              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
              : "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
          }`}
        >
          {remaining >= 0 ? (
            <>
              <TrendingUp size={11} />
              {100 - Math.min(budgetUsed, 100)}% Left
            </>
          ) : (
            <>
              <TrendingDown size={11} />
              Overbudget
            </>
          )}
        </span>
      ) : (
        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          Unset
        </span>
      ),
    },

    // 4. BUDGET UTILIZATION (Slate/Indigo)
    {
      id: "budget-health",
      eyebrow: "Budget Utilization",
      value: budgetLimit > 0 ? `${budgetUsed}%` : "Not Set",
      subtitle:
        budgetLimit > 0
          ? `${formatCurrency(Math.max(budgetLimit - spentInBudget, 0))} remaining`
          : "No monthly target active",
      icon: Gauge,
      accentBar: isOverbudget
        ? "from-rose-500 to-rose-600"
        : isNearLimit
          ? "from-amber-500 to-orange-500"
          : "from-slate-700 to-indigo-600",
      washBg: isOverbudget
        ? "from-rose-500/[0.06]"
        : isNearLimit
          ? "from-amber-500/[0.06]"
          : "from-slate-500/[0.05]",
      iconBg: isOverbudget
        ? "border border-rose-200/75 bg-rose-50/90 text-rose-600 shadow-sm dark:border-rose-500/20 dark:bg-rose-950/60 dark:text-rose-300"
        : isNearLimit
          ? "border border-amber-200/75 bg-amber-50/90 text-amber-700 shadow-sm dark:border-amber-500/20 dark:bg-amber-950/60 dark:text-amber-300"
          : "border border-slate-200/80 bg-slate-100/90 text-slate-700 shadow-sm dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-300",
      showProgressBar: budgetLimit > 0,
      progressPercent: Math.min(budgetUsed, 100),
      badge:
        budgetLimit > 0 ? (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              isOverbudget
                ? "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                : isNearLimit
                  ? "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                  : "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
            }`}
          >
            {isOverbudget ? (
              <>
                <AlertTriangle size={11} />
                Exceeded
              </>
            ) : isNearLimit ? (
              <>
                <AlertTriangle size={11} />
                Near Limit
              </>
            ) : (
              <>
                <ShieldCheck size={11} />
                Healthy
              </>
            )}
          </span>
        ) : (
          <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            Inactive
          </span>
        ),
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;

        return (
          <div
            key={card.id}
            className="sf-card sf-card-hover group relative flex flex-col justify-between overflow-hidden p-5"
          >
            <div
              className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r opacity-90 ${card.accentBar}`}
            />
            <div
              className={`pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-gradient-to-bl ${card.washBg} to-transparent blur-xl`}
            />

            <div className="relative flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                  {card.eyebrow}
                </p>
                <div className="mt-1.5">{card.badge}</div>
              </div>

              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${card.iconBg}`}
              >
                <Icon size={20} className="stroke-[2.1]" />
              </div>
            </div>

            <div className="relative mt-4">
              <h3 className="tabular-nums text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-[27px]">
                {card.value}
              </h3>
            </div>

            <div className="relative mt-3.5 border-t border-slate-100 pt-2.5 dark:border-slate-800/80">
              {card.showProgressBar ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <span>Usage</span>
                    <span className="tabular-nums">{card.subtitle}</span>
                  </div>
                  <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isOverbudget
                          ? "bg-rose-500"
                          : isNearLimit
                            ? "bg-amber-500"
                            : "bg-indigo-600"
                      }`}
                      style={{ width: `${card.progressPercent}%` }}
                    />
                  </div>
                </div>
              ) : (
                <p className="tabular-nums truncate text-xs font-medium text-slate-500 dark:text-slate-400">
                  {card.subtitle}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
