import { Link } from "react-router-dom";
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Users } from "lucide-react";
import { useDashboard } from "../../context/DashboardContextValue";
import { formatCurrency } from "../../utils/format";

export default function SplitsSnapshotWidget() {
  const { summary } = useDashboard();
  const splits = summary?.splits || {};
  const splitSummary = splits.summary || {};
  const unsettled = splits.unsettled || [];

  return (
    <section className="sf-card sf-card-hover relative flex h-full flex-col justify-between overflow-hidden p-5">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-emerald-500 via-indigo-600 to-rose-500 opacity-85" />

      <div>
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-100/90 text-slate-700 shadow-sm dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-200">
              <Users size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Lena-Dena &amp; Splits
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Quick Khata &amp; friend balances
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <Link
              to="/splits?mode=udhar&dir=they_owe"
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200/80 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 shadow-sm transition hover:bg-emerald-100 dark:border-emerald-500/20 dark:bg-emerald-950/50 dark:text-emerald-300"
            >
              <ArrowDownLeft size={12} />
              + Diye
            </Link>
            <Link
              to="/splits?mode=udhar&dir=i_owe"
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200/80 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 shadow-sm transition hover:bg-rose-100 dark:border-rose-500/20 dark:bg-rose-950/50 dark:text-rose-300"
            >
              <ArrowUpRight size={12} />
              + Liye
            </Link>
          </div>
        </div>

        {/* LENA / DENA DUAL SUMMARY TILES */}
        <div className="mb-3 grid grid-cols-2 gap-2.5">
          <div className="sf-metric-tile border-emerald-200/70 dark:border-emerald-900/40">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700/80 dark:text-emerald-400/80">
              Lena Hai
            </span>
            <p className="tabular-nums mt-0.5 text-sm font-extrabold text-emerald-700 dark:text-emerald-300">
              {formatCurrency(splitSummary.total_to_receive)}
            </p>
          </div>
          <div className="sf-metric-tile border-rose-200/70 text-right dark:border-rose-900/40">
            <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700/80 dark:text-rose-400/80">
              Dena Hai
            </span>
            <p className="tabular-nums mt-0.5 text-sm font-extrabold text-rose-700 dark:text-rose-300">
              {formatCurrency(splitSummary.total_to_pay)}
            </p>
          </div>
        </div>

        {unsettled.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-5 text-center dark:border-slate-800 dark:bg-slate-900/40">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              All settled! Record Lena-Dena (+ Diye / + Liye) or split group bills anytime.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {unsettled.map((c) => {
              const initial = (c.name || "?").trim().charAt(0).toUpperCase();
              const isLena = c.net_balance > 0;
              return (
                <div
                  key={c.id}
                  className="sf-subcard flex items-center justify-between gap-2.5 px-3 py-2 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[11px] font-extrabold ${
                        isLena
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                      }`}
                    >
                      {initial}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900 dark:text-white">
                        {c.name}
                      </p>
                      <p className="text-[10px] font-medium text-slate-400">
                        {isLena ? "You will get" : "You need to pay"}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`tabular-nums shrink-0 rounded-md px-2 py-0.5 text-xs font-extrabold ${
                      isLena
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                        : "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                    }`}
                  >
                    {isLena ? "+" : "-"}
                    {formatCurrency(Math.abs(c.net_balance))}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Link
        to="/splits"
        className="mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50/70 hover:text-indigo-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-700 dark:hover:text-indigo-300"
      >
        <span>Open Lena-Dena &amp; Splits</span>
        <ArrowRight size={13} />
      </Link>
    </section>
  );
}
