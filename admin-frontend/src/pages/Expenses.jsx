import { useEffect, useMemo, useState } from "react";
import { ReceiptText, Search } from "lucide-react";
import Layout from "../components/Layout";
import { PanelSkeleton } from "../components/ui/Skeleton";
import { PageHeader, controlClass } from "../components/ui/Primitives";
import { getAdminExpenses } from "../api/admin";
import { formatCurrency, formatDate } from "../utils/format";

export default function Expenses() {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const run = async () => {
      try {
        setLoading(true);
        setError("");

        const res = await getAdminExpenses();
        setExpenses(res?.data?.data || []);
      } catch (err) {
        setError(err?.response?.data?.message || "Unable to fetch expenses");
      } finally {
        setLoading(false);
      }
    };

    run();
  }, []);

  const filteredExpenses = useMemo(() => {
    const q = search.toLowerCase().trim();

    return expenses.filter((item) => {
      const name = (item?.user_name || "").toLowerCase();
      const email = (item?.user_email || "").toLowerCase();
      const category = (item?.category_name || "").toLowerCase();
      const note = (item?.note || "").toLowerCase();

      return (
        name.includes(q) ||
        email.includes(q) ||
        category.includes(q) ||
        note.includes(q)
      );
    });
  }, [expenses, search]);

  const filteredTotal = useMemo(
    () => filteredExpenses.reduce((sum, item) => sum + Number(item?.amount || 0), 0),
    [filteredExpenses]
  );

  return (
    <Layout>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Transactions"
          title="Platform Expenses"
          description="Review cross-user expense activity, categories, and financial logs."
          actions={
            <label className="relative w-full lg:w-96">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                size={16}
              />
              <input
                type="text"
                placeholder="Search by user, category, or note..."
                className={`h-10 w-full pl-9 pr-3.5 ${controlClass}`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
          }
        />

        {error ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-700 dark:border-rose-500/25 dark:bg-rose-950/40 dark:text-rose-300 sm:text-sm">
            {error}
          </div>
        ) : null}

        {loading ? (
          <PanelSkeleton rows={8} />
        ) : (
          <section className="sf-admin-card relative overflow-hidden">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-indigo-600 via-sky-500 to-slate-800 opacity-85" />

            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4 dark:border-slate-800/80 sm:px-6">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                  All User Expenses
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {filteredExpenses.length} matching transactions • Total:{" "}
                  <span className="tabular-nums font-semibold text-slate-700 dark:text-slate-200">
                    {formatCurrency(filteredTotal)}
                  </span>
                </p>
              </div>

              <span className="rounded-full border border-indigo-200/80 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:border-indigo-500/25 dark:bg-indigo-950/60 dark:text-indigo-300">
                {filteredExpenses.length} Records
              </span>
            </div>

            {filteredExpenses.length === 0 ? (
              <div className="px-6 py-16 text-center text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
                <div className="flex flex-col items-center gap-3">
                  <div className="sf-admin-subcard flex h-14 w-14 items-center justify-center rounded-2xl">
                    <ReceiptText size={24} className="text-slate-400" />
                  </div>
                  <span>No expenses found matching query.</span>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] text-left text-sm">
                  <thead className="border-b border-slate-200/80 bg-slate-50/85 dark:border-slate-800 dark:bg-slate-900/60">
                    <tr>
                      <th className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        User
                      </th>
                      <th className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Category
                      </th>
                      <th className="px-6 py-3.5 text-right text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Amount
                      </th>
                      <th className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Date
                      </th>
                      <th className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Note
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {filteredExpenses.map((item) => (
                      <tr
                        key={item.id}
                        className="transition-colors hover:bg-indigo-50/35 dark:hover:bg-slate-900/60"
                      >
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-800 to-indigo-700 font-bold text-white shadow-sm">
                              {(item?.user_name || "U").charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-900 dark:text-white">
                                {item?.user_name || "Unknown user"}
                              </p>
                              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                                {item?.user_email || "-"}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-6 py-4">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/80 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:border-indigo-500/25 dark:bg-indigo-950/60 dark:text-indigo-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
                            {item?.category_name || "Uncategorized"}
                          </span>
                        </td>

                        <td className="tabular-nums px-6 py-4 text-right font-extrabold text-rose-600 dark:text-rose-400">
                          {formatCurrency(item?.amount || 0)}
                        </td>

                        <td className="px-6 py-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                          {formatDate(item?.expense_date)}
                        </td>

                        <td className="px-6 py-4 text-xs font-medium text-slate-600 dark:text-slate-300">
                          {item?.note || "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>
    </Layout>
  );
}
