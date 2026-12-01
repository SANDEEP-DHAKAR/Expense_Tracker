import AppShell from "../components/AppShell";

import AddExpenseQuick from "../components/dashboard/AddExpenseQuick";
import BudgetSection from "../components/dashboard/BudgetSection";
import CategoryBreakdown from "../components/dashboard/CategoryBreakdown";
import ChartsSection from "../components/dashboard/ChartsSection";
import Header from "../components/dashboard/Header";
import RecentTransactions from "../components/dashboard/RecentTransactions";
import StatsCards from "../components/dashboard/StatsCards";
import UpcomingRecurringWidget from "../components/dashboard/UpcomingRecurringWidget";
import GoalsSnapshotWidget from "../components/dashboard/GoalsSnapshotWidget";
import SmartInsightsWidget from "../components/dashboard/SmartInsightsWidget";
import SplitsSnapshotWidget from "../components/dashboard/SplitsSnapshotWidget";
import WalletsSnapshotWidget from "../components/dashboard/WalletsSnapshotWidget";

import { PanelSkeleton } from "../components/ui/Skeleton";
import { useDashboard } from "../context/DashboardContextValue";

export default function DashboardLayout() {
  const { loading, error, refresh } = useDashboard();

  return (
    <AppShell>
      <div className="space-y-5">
        {/* TOP OVERVIEW HEADER */}
        <Header />

        {/* ERROR BANNER */}
        {error ? (
          <div className="sf-card border-rose-200/80 bg-rose-50/80 p-5 dark:border-rose-900/50 dark:bg-rose-950/30">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-base font-bold text-rose-700 dark:text-rose-300">
                  Something went wrong
                </h3>
                <p className="mt-1 text-sm text-rose-600/90 dark:text-rose-200/80">
                  {error}
                </p>
              </div>

              <button
                type="button"
                onClick={refresh}
                className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-rose-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-500 active:scale-[0.98]"
              >
                Retry
              </button>
            </div>
          </div>
        ) : null}

        {/* LOADING SKELETON */}
        {loading ? (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <PanelSkeleton key={index} rows={2} />
              ))}
            </div>

            <div className="grid gap-5 xl:grid-cols-12">
              <div className="xl:col-span-7">
                <PanelSkeleton rows={6} />
              </div>
              <div className="xl:col-span-5">
                <PanelSkeleton rows={6} />
              </div>
            </div>

            <div className="grid gap-5 xl:grid-cols-12">
              <div className="xl:col-span-4">
                <PanelSkeleton rows={5} />
              </div>
              <div className="xl:col-span-8">
                <PanelSkeleton rows={5} />
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* BAND 1: 4 CORE KPI STATS */}
            <StatsCards />

            {/* BAND 2: ANALYTICS CHARTS (MONTHLY TREND 7/12 + CATEGORY SPEND 5/12) */}
            <ChartsSection />

            {/* BAND 3: QUICK ADD EXPENSE (4/12) + RECENT TRANSACTIONS LEDGER (8/12) */}
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-stretch">
              <div className="min-w-0 xl:col-span-5 2xl:col-span-4">
                <AddExpenseQuick />
              </div>
              <div className="min-w-0 xl:col-span-7 2xl:col-span-8">
                <RecentTransactions />
              </div>
            </div>

            {/* BAND 4: MONTHLY BUDGET + CATEGORY BREAKDOWN + WALLETS */}
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3 xl:items-stretch">
              <BudgetSection />
              <CategoryBreakdown />
              <WalletsSnapshotWidget />
            </div>

            {/* BAND 5: UPCOMING BILLS + SAVINGS GOALS */}
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:items-stretch">
              <UpcomingRecurringWidget />
              <GoalsSnapshotWidget />
            </div>

            {/* BAND 6: SMART INSIGHTS + SPLITS & UDHAR */}
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:items-stretch">
              <SmartInsightsWidget />
              <SplitsSnapshotWidget />
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
