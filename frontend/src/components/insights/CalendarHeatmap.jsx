import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  Flame,
  Sparkles,
  TrendingUp,
} from "lucide-react";

import { formatCurrency, formatDate } from "../../utils/format";

const WEEKDAY_HEADERS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const getCellClasses = (dayItem, isSelected) => {
  const baseRing = isSelected
    ? "ring-2 ring-emerald-500 ring-offset-2 ring-offset-white dark:ring-offset-slate-900"
    : dayItem.is_today
      ? "ring-2 ring-cyan-500/70"
      : "";

  if (dayItem.is_future && dayItem.spend_total === 0) {
    return `border-slate-200/60 bg-slate-50/40 text-slate-400 dark:border-slate-800/60 dark:bg-slate-950/30 dark:text-slate-600 ${baseRing}`;
  }

  switch (dayItem.intensity) {
    case 4:
      return `border-rose-300 bg-rose-500/20 text-rose-900 hover:bg-rose-500/30 dark:border-rose-800/70 dark:bg-rose-950/60 dark:text-rose-200 ${baseRing}`;
    case 3:
      return `border-orange-300 bg-orange-400/20 text-orange-900 hover:bg-orange-400/30 dark:border-orange-800/70 dark:bg-orange-950/50 dark:text-orange-200 ${baseRing}`;
    case 2:
      return `border-amber-300 bg-amber-300/25 text-amber-900 hover:bg-amber-300/35 dark:border-amber-800/60 dark:bg-amber-950/45 dark:text-amber-200 ${baseRing}`;
    case 1:
      return `border-cyan-200 bg-cyan-500/12 text-cyan-900 hover:bg-cyan-500/20 dark:border-cyan-900/60 dark:bg-cyan-950/40 dark:text-cyan-200 ${baseRing}`;
    default:
      return `border-emerald-200/80 bg-emerald-50/75 text-emerald-900 hover:bg-emerald-100/70 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-200 ${baseRing}`;
  }
};

export default function CalendarHeatmap({ calendarData }) {
  const days = useMemo(() => calendarData?.days || [], [calendarData]);
  const summary = calendarData?.summary || {};
  const firstWeekday = Number(calendarData?.first_weekday || 0);

  const defaultSelectedDate = useMemo(() => {
    if (!days.length) return null;
    const today = days.find((d) => d.is_today);
    if (today) return today.date;
    const highest = [...days].sort((a, b) => b.spend_total - a.spend_total)[0];
    return highest?.spend_total > 0 ? highest.date : days[0].date;
  }, [days]);

  const [selectedDate, setSelectedDate] = useState(null);

  useEffect(() => {
    setSelectedDate(defaultSelectedDate);
  }, [defaultSelectedDate]);

  const activeDay = useMemo(
    () => days.find((d) => d.date === selectedDate) || days[0] || null,
    [days, selectedDate]
  );

  if (!calendarData || days.length === 0) {
    return null;
  }

  const leadingBlanks = Array.from({ length: firstWeekday });

  return (
    <section className="rounded-[30px] border border-emerald-100/70 bg-white/85 p-5 shadow-sm backdrop-blur-2xl sm:p-6 dark:border-slate-800 dark:bg-slate-900/85">
      {/* HEADER + LEGEND */}
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <CalendarDays size={20} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Daily Spending Calendar Heatmap
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any date to inspect that day&apos;s expenses &amp; inflows
              {calendarData.daily_budget_target > 0
                ? ` • Daily budget guide: ${formatCurrency(calendarData.daily_budget_target)}/day`
                : ""}
            </p>
          </div>
        </div>

        {/* HEAT LEGEND */}
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded border border-emerald-300 bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60" />
            ₹0 (No Spend)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded border border-cyan-300 bg-cyan-500/20" />
            Low
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded border border-amber-300 bg-amber-300/40" />
            Med
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded border border-orange-300 bg-orange-400/40" />
            High
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded border border-rose-400 bg-rose-500/35" />
            Peak
          </span>
        </div>
      </div>

      {/* STREAK & SUMMARY STRIP */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/60 px-3.5 py-2.5 dark:border-emerald-900/40 dark:bg-emerald-950/25">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
            No-Spend Days
          </p>
          <p className="mt-0.5 text-lg font-black text-slate-900 dark:text-white">
            {summary.no_spend_days || 0}
            <span className="ml-1 text-xs font-medium text-slate-500">
              / {calendarData.days_evaluated || 0}d
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200/70 bg-amber-50/60 px-3.5 py-2.5 dark:border-amber-900/40 dark:bg-amber-950/25">
          <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
            <Flame size={12} />
            Best Zero-Spend Streak
          </p>
          <p className="mt-0.5 text-lg font-black text-slate-900 dark:text-white">
            {summary.longest_no_spend_streak || 0} days
            {summary.current_no_spend_streak > 0 && (
              <span className="ml-1.5 rounded-full bg-amber-200/70 px-1.5 py-0.5 text-[10px] font-bold text-amber-900 dark:bg-amber-900/50 dark:text-amber-200">
                {summary.current_no_spend_streak}d active
              </span>
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200/70 bg-rose-50/60 px-3.5 py-2.5 dark:border-rose-900/40 dark:bg-rose-950/25">
          <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-300">
            <TrendingUp size={12} />
            Peak Spend Day
          </p>
          <p className="mt-0.5 text-lg font-black text-slate-900 dark:text-white">
            {summary.highest_spend_day
              ? formatCurrency(summary.highest_spend_day.amount)
              : formatCurrency(0)}
          </p>
          {summary.highest_spend_day?.date && (
            <p className="text-[10px] font-medium text-slate-500">
              {formatDate(summary.highest_spend_day.date)}
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-cyan-200/70 bg-cyan-50/60 px-3.5 py-2.5 dark:border-cyan-900/40 dark:bg-cyan-950/25">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
            Avg / Active Day
          </p>
          <p className="mt-0.5 text-lg font-black text-slate-900 dark:text-white">
            {formatCurrency(summary.avg_active_day_spend || 0)}
          </p>
          <p className="text-[10px] font-medium text-slate-500">
            Across {summary.active_spend_days || 0} active day(s)
          </p>
        </div>
      </div>

      {/* MAIN HEATMAP + DAY DETAIL PANEL */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.45fr)_340px]">
        {/* CALENDAR GRID */}
        <div>
          <div className="mb-2 grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {WEEKDAY_HEADERS.map((wd) => (
              <div key={wd} className="py-1">
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {leadingBlanks.map((_, idx) => (
              <div
                key={`blank-${idx}`}
                className="h-14 sm:h-16 rounded-xl border border-transparent"
              />
            ))}

            {days.map((d) => {
              const isSelected = activeDay?.date === d.date;
              return (
                <button
                  key={d.date}
                  type="button"
                  onClick={() => setSelectedDate(d.date)}
                  className={`group relative flex h-14 sm:h-16 flex-col justify-between rounded-xl border p-1.5 sm:p-2 text-left transition ${getCellClasses(
                    d,
                    isSelected
                  )}`}
                  title={`${d.date}: Spent ${formatCurrency(d.spend_total)}${
                    d.income_total > 0
                      ? ` | Income ${formatCurrency(d.income_total)}`
                      : ""
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold leading-none">
                      {d.day}
                    </span>
                    <div className="flex items-center gap-1">
                      {d.income_total > 0 && (
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-emerald-500"
                          title="Income received"
                        />
                      )}
                      {d.tx_count > 0 && (
                        <span className="hidden sm:inline-flex rounded bg-white/70 px-1 text-[9px] font-bold text-slate-700 dark:bg-slate-900/70 dark:text-slate-300">
                          {d.tx_count}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="truncate text-[10px] font-extrabold leading-tight">
                    {d.spend_total > 0
                      ? formatCurrency(d.spend_total, true)
                      : d.is_future
                        ? "-"
                        : "₹0"}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* SELECTED DAY INSPECTOR */}
        <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/60">
          {activeDay ? (
            <>
              <div className="border-b border-slate-200/80 pb-3 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Day Breakdown
                  </span>
                  {activeDay.is_today && (
                    <span className="rounded-full bg-cyan-100 px-2 py-0.5 text-[10px] font-bold text-cyan-700 dark:bg-cyan-950/50 dark:text-cyan-300">
                      Today
                    </span>
                  )}
                </div>
                <h4 className="mt-1 text-base font-black text-slate-900 dark:text-white">
                  {formatDate(activeDay.date)}
                </h4>

                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-white p-2.5 dark:bg-slate-900">
                    <p className="text-[10px] font-semibold uppercase text-slate-400">
                      Spent
                    </p>
                    <p className="text-sm font-black text-rose-600 dark:text-rose-400">
                      {formatCurrency(activeDay.spend_total)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white p-2.5 dark:bg-slate-900">
                    <p className="text-[10px] font-semibold uppercase text-slate-400">
                      Income
                    </p>
                    <p className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                      {formatCurrency(activeDay.income_total)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex-1 space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {activeDay.expenses.length === 0 &&
                activeDay.incomes.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-center">
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                      <Sparkles size={18} />
                    </div>
                    <p className="mt-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                      {activeDay.is_future
                        ? "Upcoming Date"
                        : "Zero-Spend Day!"}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {activeDay.is_future
                        ? "No entries scheduled for this day yet."
                        : "No expenses were logged on this date."}
                    </p>
                  </div>
                ) : (
                  <>
                    {activeDay.incomes.map((inc) => (
                      <div
                        key={`inc-${inc.id}`}
                        className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200/70 bg-emerald-50/60 px-3 py-2 text-xs dark:border-emerald-900/40 dark:bg-emerald-950/30"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <ArrowDownLeft
                            size={14}
                            className="shrink-0 text-emerald-600 dark:text-emerald-400"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-bold text-slate-800 dark:text-slate-100">
                              {inc.note || inc.source}
                            </p>
                            <p className="truncate text-[10px] text-slate-500">
                              Income • {inc.source}
                              {inc.account_name ? ` • ${inc.account_name}` : ""}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 font-black text-emerald-600 dark:text-emerald-400">
                          +{formatCurrency(inc.amount)}
                        </span>
                      </div>
                    ))}

                    {activeDay.expenses.map((exp) => (
                      <div
                        key={`exp-${exp.id}`}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <ArrowUpRight
                            size={14}
                            className="shrink-0 text-rose-500"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-bold text-slate-800 dark:text-slate-100">
                              {exp.note}
                            </p>
                            <p className="truncate text-[10px] text-slate-500">
                              {exp.category_name}
                              {exp.account_name ? ` • ${exp.account_name}` : ""}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 font-black text-slate-900 dark:text-white">
                          -{formatCurrency(exp.amount)}
                        </span>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}
