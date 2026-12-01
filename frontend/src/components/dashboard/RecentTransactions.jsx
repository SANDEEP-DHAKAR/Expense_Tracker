import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, ReceiptText, Wallet } from "lucide-react";

import { useDashboard } from "../../context/DashboardContextValue";
import { formatCurrency, formatDate } from "../../utils/format";

export default function RecentTransactions() {
  const { summary } = useDashboard();
  const data = summary?.recent_transactions || [];

  return (
    <section className="sf-card relative flex h-full flex-col justify-between overflow-hidden">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-slate-800 via-indigo-600 to-slate-500 opacity-85" />

      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4 dark:border-slate-800/80 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-100/90 text-slate-700 shadow-sm dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-200">
            <ReceiptText size={19} />
          </div>
          <div>
            <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white sm:text-lg">
              Recent Transactions
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Your latest recorded expenses
            </p>
          </div>
        </div>

        <Link
          to="/expenses"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50/70 hover:text-indigo-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-indigo-700 dark:hover:text-indigo-300"
        >
          <span>View All</span>
          <ArrowRight size={13} />
        </Link>
      </div>

      {/* EMPTY STATE */}
      {data.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
          <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <ReceiptText size={22} />
          </div>

          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            No transactions yet
          </h3>

          <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Add your first expense using the Quick Add panel to start tracking.
          </p>
        </div>
      ) : (
        <div className="flex-1 overflow-hidden">
          {/* DESKTOP TABLE */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left">
              <thead className="border-b border-slate-200/80 bg-slate-50/85 dark:border-slate-800 dark:bg-slate-900/60">
                <tr>
                  <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Expense
                  </th>
                  <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Category
                  </th>
                  <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Date
                  </th>
                  <th className="px-5 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Amount
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {data.slice(0, 6).map((txn, index) => (
                  <tr
                    key={txn.id}
                    className="group transition-colors hover:bg-indigo-50/35 dark:hover:bg-slate-900/60"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200/80 bg-slate-50 text-xs font-bold text-slate-700 transition group-hover:border-indigo-200 group-hover:bg-indigo-50 group-hover:text-indigo-700 dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-300">
                          {index + 1}
                        </div>
                        <div className="min-w-0">
                          <p className="max-w-[200px] truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {txn.note || "No note"}
                          </p>
                          {txn.account && (
                            <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                              <Wallet size={10} className="text-indigo-500" />
                              {txn.account}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:border-slate-700/70 dark:bg-slate-800/90 dark:text-slate-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
                        {txn.category || "Uncategorized"}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                      {formatDate(txn.date)}
                    </td>

                    <td className="px-5 py-3.5 text-right">
                      <span className="tabular-nums inline-flex items-center gap-1 rounded-lg border border-rose-200/70 bg-rose-50/90 px-2.5 py-1 text-xs font-bold text-rose-700 dark:border-rose-500/20 dark:bg-rose-950/50 dark:text-rose-300">
                        <ArrowUpRight size={13} />
                        {formatCurrency(txn.amount)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* MOBILE CARDS */}
          <div className="space-y-2.5 p-4 md:hidden">
            {data.slice(0, 5).map((txn, index) => (
              <div
                key={txn.id}
                className="sf-subcard flex items-center justify-between gap-3 p-3"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-xs font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {index + 1}
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {txn.note || "No note"}
                    </h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>{txn.category || "Uncategorized"}</span>
                      <span>•</span>
                      <span>{formatDate(txn.date)}</span>
                      {txn.account && (
                        <>
                          <span>•</span>
                          <span className="text-indigo-600 dark:text-indigo-400">
                            {txn.account}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <span className="tabular-nums shrink-0 rounded-lg border border-rose-200/70 bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700 dark:border-rose-500/20 dark:bg-rose-950/50 dark:text-rose-300">
                  {formatCurrency(txn.amount)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
