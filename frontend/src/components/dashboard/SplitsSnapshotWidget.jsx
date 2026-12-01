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
    <section className="sf-card flex h-full flex-col justify-between p-5">
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <Users size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Lena-Dena &amp; Splits
              </h2>
              <p className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                Lena: {formatCurrency(splitSummary.total_to_receive)} • Dena:{" "}
                {formatCurrency(splitSummary.total_to_pay)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <Link
              to="/splits?mode=udhar&dir=they_owe"
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700 transition hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300"
            >
              <ArrowDownLeft size={12} />
              + Diye
            </Link>
            <Link
              to="/splits?mode=udhar&dir=i_owe"
              className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-700 transition hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-300"
            >
              <ArrowUpRight size={12} />
              + Liye
            </Link>
          </div>
        </div>

        {unsettled.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center dark:border-slate-800 dark:bg-slate-900/40">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              All settled! Record Lena-Dena (+ Diye / + Liye) or split group bills anytime.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {unsettled.map((c) => (
              <div
                key={c.id}
                className="sf-subcard flex items-center justify-between px-3.5 py-2.5 text-xs"
              >
                <span className="truncate font-semibold text-slate-900 dark:text-white">
                  {c.name}
                </span>
                <span
                  className={`tabular-nums shrink-0 font-bold ${
                    c.net_balance > 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {c.net_balance > 0 ? "+" : "-"}
                  {formatCurrency(Math.abs(c.net_balance))}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <Link
        to="/splits"
        className="mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-700 dark:hover:text-indigo-300"
      >
        <span>Open Lena-Dena &amp; Splits</span>
        <ArrowRight size={13} />
      </Link>
    </section>
  );
}
