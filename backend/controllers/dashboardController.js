const {
    getDashboardSummary,
    getCategoryBreakdown,
    getRecentExpenses,
    getMonthlyData
} = require('../services/dashboardService');

const { getBudgetStatus } = require('../services/budgetService'); // 🔥 IMPORTANT
const {
    processDueRecurringExpenses,
    fetchRecurringOverviewOnly,
} = require('../services/recurringService');
const { fetchAccountsOverview } = require('../services/accountService');
const { fetchGoalsOverview } = require('../services/goalService');
const { computeInsightsForUser } = require('../services/insightsService');
const { fetchSplitsOverview } = require('../services/splitService');

// 🧾 Dashboard Controller
const getDashboard = async (req, res) => {
    try {
        const userId = req.user.id;

        // Auto-process any due recurring bills before aggregating dashboard stats
        await processDueRecurringExpenses(userId).catch(() => null);

        // 🔥 Parallel calls (FAST 💀)
        const [
            summary,
            categoryData,
            recent,
            monthlyGraph,
            budgetStatus,
            recurringOverview,
            accountsOverview,
            goalsOverview,
            insightsOverview,
            splitsOverview
        ] = await Promise.all([
            getDashboardSummary(userId),
            getCategoryBreakdown(userId),
            getRecentExpenses(userId),
            getMonthlyData(userId),
            getBudgetStatus(userId),
            fetchRecurringOverviewOnly(userId).catch(() => ({ items: [], summary: {} })),
            fetchAccountsOverview(userId).catch(() => ({ accounts: [], summary: {} })),
            fetchGoalsOverview(userId).catch(() => ({ goals: [], summary: {} })),
            computeInsightsForUser(userId).catch(() => null),
            fetchSplitsOverview(userId).catch(() => ({ contacts: [], summary: {} }))
        ]);

        const upcomingRecurring = (recurringOverview?.items || [])
            .filter((item) => item.is_active)
            .slice(0, 4);

        res.json({
            success: true,

            // 📊 SUMMARY
            summary: {
                total_expense: Number(summary?.total_expense ?? 0),
                monthly_expense: Number(summary?.monthly_expense ?? 0),
                today_expense: Number(summary?.today_expense ?? 0),
                total_income: Number(summary?.total_income ?? 0),
                monthly_income: Number(summary?.monthly_income ?? 0),
                net_balance: Number(summary?.net_balance ?? 0),
                monthly_net_cashflow: Number(summary?.monthly_net_cashflow ?? 0)
            },

            // 📂 CATEGORY BREAKDOWN
            category_breakdown: categoryData.map(item => ({
                name: item.name,
                total: Number(item.total ?? 0)
            })),

            // 🧾 RECENT TRANSACTIONS
            recent_transactions: recent.map(item => ({
                id: item.id,
                amount: Number(item.amount),
                note: item.note,
                date: item.expense_date,
                category: item.category_name || "Uncategorized",
                account: item.account_name || null
            })),

            // 📈 MONTHLY GRAPH (EXPENSE, INCOME, BUDGET & CASHFLOW)
            monthly_graph: monthlyGraph.map(item => ({
                month: item.month,
                total: Number(item.total ?? 0),
                income: Number(item.income ?? 0),
                budget: Number(item.budget ?? 0),
                savings: Number(item.savings ?? 0),
                net_cashflow: Number(item.net_cashflow ?? 0)
            })),

            // 💰 BUDGET + ALERT 🚨
            budget: budgetStatus,

            // 🔁 RECURRING BILLS & SUBSCRIPTIONS
            recurring: {
                summary: recurringOverview?.summary || {},
                upcoming: upcomingRecurring
            },

            // 💳 PAYMENT ACCOUNTS & WALLETS
            accounts: {
                summary: accountsOverview?.summary || {},
                items: accountsOverview?.accounts || []
            },

            // 🎯 SAVINGS GOALS SNAPSHOT
            goals: {
                summary: goalsOverview?.summary || {},
                items: (goalsOverview?.goals || []).filter((g) => g.status === "active").slice(0, 3)
            },

            // 🧠 SMART INSIGHTS SNAPSHOT
            insights: insightsOverview
                ? {
                      health: insightsOverview.health,
                      overview: {
                          avg_daily_spend: insightsOverview.overview.avg_daily_spend,
                          projected_spend: insightsOverview.overview.projected_spend,
                          recommended_daily_cap: insightsOverview.overview.recommended_daily_cap,
                          weekend_share_pct: insightsOverview.overview.weekend_share_pct,
                      },
                      top_insights: (insightsOverview.insights || []).slice(0, 3),
                  }
                : null,

            // 🤝 SPLIT EXPENSES & UDHAR SNAPSHOT
            splits: {
                summary: splitsOverview?.summary || {},
                unsettled: (splitsOverview?.contacts || [])
                    .filter((c) => c.status !== "settled")
                    .slice(0, 4),
            }
        });

    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message
        });
    }
};

// 📊 Separate Monthly Graph API
const getMonthlyGraph = async (req, res) => {
    try {
        const userId = req.user.id;

        const data = await getMonthlyData(userId);

        res.json({
            success: true,
            data: data.map(item => ({
                month: item.month,
                total: Number(item.total ?? 0),
                income: Number(item.income ?? 0),
                budget: Number(item.budget ?? 0),
                savings: Number(item.savings ?? 0),
                net_cashflow: Number(item.net_cashflow ?? 0)
            }))
        });

    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message
        });
    }
};

module.exports = {
    getDashboard,
    getMonthlyGraph
};