import { Link } from "react-router-dom";
import { ArrowRight, Users } from "lucide-react";
import { useDashboard } from "../../context/DashboardContextValue";
import { formatCurrency } from "../../utils/format";

export default function SplitsSnapshotWidget() {
  const { summary } = useDashboard();
  const splits = summary?.splits || {};
  const splitSummary = splits.summary || {};
  const unsettled = splits.unsettled || [];

  return (
    <section className="relative overflow-hidden rounded-[28px] border border-white/60 bg-white/80 p-5 shadow-[0_20px_60px_-20px_rgba(16,185,129,0.25)] backdrop-blur-2xl dark:border-slate-800/70 dark:bg-slate-900/85">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white shadow-lg shadow-teal-500/30">
            <Users size={18} />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Splits &amp; Udhar
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Lena: {formatCurrency(splitSummary.total_to_receive)} • Dena:{" "}
              {formatCurrency(splitSummary.total_to_pay)}
            </p>
          </div>
        </div>
      </div>

      {unsettled.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-emerald-200/70 bg-emerald-50/30 p-4 text-center dark:border-emerald-900/30 dark:bg-emerald-950/10">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
            All settled! Split group bills or record Udhar entries with friends.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {unsettled.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white/75 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/50"
            >
              <span className="truncate font-semibold text-slate-900 dark:text-white">
                {c.name}
              </span>
              <span
                className={`shrink-0 font-bold ${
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

      <Link
        to="/splits"
        className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-teal-500 to-emerald-600 py-2.5 text-xs font-bold text-white shadow-md shadow-teal-500/20 transition hover:scale-[1.01]"
      >
        <span>Open Splits &amp; Udhar</span>
        <ArrowRight size={14} />
      </Link>
    </section>
  );
}
