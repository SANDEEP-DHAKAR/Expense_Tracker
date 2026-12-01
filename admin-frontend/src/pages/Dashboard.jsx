import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Ban,
  FolderKanban,
  Megaphone,
  ReceiptText,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import Layout from "../components/Layout";
import { PanelSkeleton } from "../components/ui/Skeleton";
import { PageHeader, secondaryButtonClass } from "../components/ui/Primitives";
import { getAdminDashboard } from "../api/admin";
import { formatCurrency, formatDate } from "../utils/format";

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 px-3.5 py-2.5 shadow-lg backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        {label}
      </p>
      <p className="tabular-nums mt-0.5 text-sm font-extrabold text-indigo-700 dark:text-indigo-300">
        {formatCurrency(payload[0]?.value || 0)}
      </p>
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const run = async () => {
      try {
        setLoading(true);
        setError("");

        const res = await getAdminDashboard();
        setData(res?.data?.data || res?.data || null);
      } catch (err) {
        setError(err?.response?.data?.message || "Unable to fetch dashboard");
      } finally {
        setLoading(false);
      }
    };

    run();
  }, []);

  const expenses = data?.recentExpenses ?? [];
  const monthlyTrend = data?.monthlyTrend ?? [];

  const cards = [
    {
      label: "Total Users",
      value: data?.totalUsers || 0,
      sublabel: `${data?.suspendedUsers || 0} suspended`,
      icon: Users,
      topBar: "from-indigo-600 to-sky-500",
      wash: "from-indigo-500/[0.07]",
      iconBg:
        "border border-indigo-200/80 bg-indigo-50 text-indigo-700 dark:border-indigo-500/25 dark:bg-indigo-950/60 dark:text-indigo-300",
      badgeBg:
        "border-indigo-200/80 bg-indigo-50 text-indigo-700 dark:border-indigo-500/25 dark:bg-indigo-950/50 dark:text-indigo-300",
    },
    {
      label: "Platform Spend",
      value: formatCurrency(data?.totalExpenses || 0),
      sublabel: `${data?.totalExpenseCount || 0} transactions`,
      icon: ReceiptText,
      topBar: "from-sky-500 to-indigo-600",
      wash: "from-sky-500/[0.07]",
      iconBg:
        "border border-sky-200/80 bg-sky-50 text-sky-700 dark:border-sky-500/25 dark:bg-sky-950/60 dark:text-sky-300",
      badgeBg:
        "border-sky-200/80 bg-sky-50 text-sky-700 dark:border-sky-500/25 dark:bg-sky-950/50 dark:text-sky-300",
    },
    {
      label: "Categories",
      value: data?.totalCategories || 0,
      sublabel: `${data?.globalCategories || 0} global defaults`,
      icon: FolderKanban,
      topBar: "from-violet-600 to-indigo-500",
      wash: "from-violet-500/[0.07]",
      iconBg:
        "border border-violet-200/80 bg-violet-50 text-violet-700 dark:border-violet-500/25 dark:bg-violet-950/60 dark:text-violet-300",
      badgeBg:
        "border-violet-200/80 bg-violet-50 text-violet-700 dark:border-violet-500/25 dark:bg-violet-950/50 dark:text-violet-300",
    },
    {
      label: "Broadcasts Sent",
      value: data?.totalBroadcasts || 0,
      sublabel: "System announcements",
      icon: Megaphone,
      topBar: "from-amber-500 to-orange-500",
      wash: "from-amber-500/[0.07]",
      iconBg:
        "border border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-500/25 dark:bg-amber-950/60 dark:text-amber-300",
      badgeBg:
        "border-amber-200/80 bg-amber-50 text-amber-800 dark:border-amber-500/25 dark:bg-amber-950/50 dark:text-amber-300",
    },
  ];

  return (
    <Layout>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Overview"
          title="Admin Dashboard"
          description="Platform health, user activity, cross-user transaction volume, and governance controls."
          actions={
            <>
              <Link to="/categories" className={secondaryButtonClass}>
                <FolderKanban size={15} />
                Global Categories
              </Link>
              <Link to="/broadcasts" className={secondaryButtonClass}>
                <Megaphone size={15} />
                Send Broadcast
              </Link>
            </>
          }
        />

        {error ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-700 dark:border-rose-500/25 dark:bg-rose-950/40 dark:text-rose-300 sm:text-sm">
            {error}
          </div>
        ) : null}

        {loading ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <PanelSkeleton key={i} rows={2} />
              ))}
            </div>
            <PanelSkeleton rows={7} />
          </>
        ) : data ? (
          <>
            {/* KPI CARDS */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {cards.map((card) => {
                const Icon = card.icon;

                return (
                  <div
                    key={card.label}
                    className="sf-admin-card sf-admin-card-hover group relative flex flex-col justify-between overflow-hidden p-5"
                  >
                    <div
                      className={`pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r opacity-90 ${card.topBar}`}
                    />
                    <div
                      className={`pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-gradient-to-bl ${card.wash} to-transparent blur-xl`}
                    />

                    <div className="relative flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                          {card.label}
                        </p>
                        <p className="tabular-nums mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-[28px]">
                          {card.value}
                        </p>
                      </div>

                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-sm transition-transform duration-200 group-hover:scale-105 ${card.iconBg}`}
                      >
                        <Icon size={20} />
                      </div>
                    </div>

                    <div className="relative mt-4 border-t border-slate-100 pt-3 dark:border-slate-800/80">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${card.badgeBg}`}
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        {card.sublabel || "Platform Active"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* PLATFORM 6-MONTH TREND */}
            <section className="sf-admin-card relative overflow-hidden p-5 sm:p-6">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-indigo-600 via-sky-500 to-slate-800 opacity-85" />

              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-200/80 bg-indigo-50 text-indigo-700 shadow-sm dark:border-indigo-500/25 dark:bg-indigo-950/60 dark:text-indigo-300">
                    <TrendingUp size={19} />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                      6-Month Platform Spend Trend
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Aggregate cross-user transaction volume by month
                    </p>
                  </div>
                </div>

                <Link
                  to="/users"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200/80 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/25 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
                >
                  <Ban size={13} />
                  {data?.suspendedUsers || 0} Suspended Account(s)
                </Link>
              </div>

              {monthlyTrend.length === 0 ? (
                <div className="sf-admin-subcard flex h-52 items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                  No multi-month expense trend data recorded yet.
                </div>
              ) : (
                <div className="sf-admin-subcard h-72 w-full p-3 sm:p-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyTrend}>
                      <defs>
                        <linearGradient id="adminSpendBar" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#4f46e5" />
                          <stop offset="100%" stopColor="#0ea5e9" />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="4 4"
                        stroke="rgba(148,163,184,0.18)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="month"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "#64748b", fontSize: 12, fontWeight: 600 }}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "#64748b", fontSize: 12, fontWeight: 600 }}
                        tickFormatter={(v) => formatCurrency(v, true)}
                      />
                      <Tooltip content={<ChartTooltip />} />
                      <Bar
                        dataKey="total"
                        name="Total Spent"
                        fill="url(#adminSpendBar)"
                        radius={[8, 8, 0, 0]}
                        maxBarSize={48}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            {/* RECENT EXPENSES TABLE */}
            <section className="sf-admin-card relative overflow-hidden">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-slate-800 via-indigo-600 to-sky-500 opacity-85" />

              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4 dark:border-slate-800/80 sm:px-6">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                    Recent Platform Expenses
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Latest cross-user transactions recorded in system
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-indigo-200/80 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:border-indigo-500/25 dark:bg-indigo-950/60 dark:text-indigo-300">
                    {expenses.length} Records
                  </span>
                  <Link
                    to="/expenses"
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                  >
                    <span>All Logs</span>
                    <ArrowRight size={13} />
                  </Link>
                </div>
              </div>

              {expenses.length === 0 ? (
                <div className="px-6 py-14 text-center text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
                  No recent expenses found.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left text-sm">
                    <thead className="border-b border-slate-200/80 bg-slate-50/85 dark:border-slate-800 dark:bg-slate-900/60">
                      <tr>
                        <th className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          User
                        </th>
                        <th className="px-6 py-3.5 text-right text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Amount
                        </th>
                        <th className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Note
                        </th>
                        <th className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Created Date
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {expenses.map((item) => (
                        <tr
                          key={item.id}
                          className="transition-colors hover:bg-indigo-50/35 dark:hover:bg-slate-900/60"
                        >
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-indigo-200/75 bg-indigo-50 text-xs font-bold text-indigo-700 dark:border-indigo-500/25 dark:bg-indigo-950/60 dark:text-indigo-300">
                                {(item.user_name || "U").charAt(0).toUpperCase()}
                              </span>
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {item.user_name || "Unknown user"}
                              </span>
                            </div>
                          </td>

                          <td className="tabular-nums px-6 py-4 text-right font-extrabold text-rose-600 dark:text-rose-400">
                            {formatCurrency(item.amount || 0)}
                          </td>

                          <td className="px-6 py-4 text-xs font-medium text-slate-600 dark:text-slate-300">
                            {item.note || "-"}
                          </td>

                          <td className="px-6 py-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                            {formatDate(item.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        ) : null}
      </div>
    </Layout>
  );
}
