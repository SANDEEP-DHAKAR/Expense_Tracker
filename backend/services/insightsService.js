const db = require("../config/db");

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const getPreviousMonth = (monthStr) => {
    const [year, month] = monthStr.split("-").map(Number);
    if (month === 1) return `${year - 1}-12`;
    return `${year}-${String(month - 1).padStart(2, "0")}`;
};

const getMonthMeta = (monthStr) => {
    const [year, month] = monthStr.split("-").map(Number);
    const totalDays = new Date(year, month, 0).getDate();
    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    let daysElapsed = totalDays;
    let daysRemaining = 0;

    if (monthStr === currentMonthStr) {
        daysElapsed = Math.max(now.getDate(), 1);
        daysRemaining = Math.max(totalDays - daysElapsed, 0);
    } else if (monthStr > currentMonthStr) {
        daysElapsed = 0;
        daysRemaining = totalDays;
    }

    return { totalDays, daysElapsed, daysRemaining, isCurrentMonth: monthStr === currentMonthStr };
};

const computeInsightsForUser = async (userId, month = new Date().toISOString().slice(0, 7)) => {
    await db.ensureFeatureTables?.();

    if (!MONTH_REGEX.test(month)) {
        const err = new Error("month must be in YYYY-MM format");
        err.status = 400;
        throw err;
    }

    const prevMonth = getPreviousMonth(month);
    const { totalDays, daysElapsed, daysRemaining, isCurrentMonth } = getMonthMeta(month);

    const [
        [expSummaryRows],
        [incSummaryRows],
        [budgetRows],
        [catComparisonRows],
        [dayOfWeekRows],
        [paymentModeRows],
        [recurringRows],
        [goalRows],
        [catBudgetRows],
    ] = await Promise.all([
        db.query(
            `SELECT
                COALESCE(SUM(CASE WHEN DATE_FORMAT(expense_date, '%Y-%m') = ? THEN amount ELSE 0 END), 0) AS current_spend,
                COALESCE(SUM(CASE WHEN DATE_FORMAT(expense_date, '%Y-%m') = ? THEN amount ELSE 0 END), 0) AS prev_spend,
                COUNT(CASE WHEN DATE_FORMAT(expense_date, '%Y-%m') = ? THEN 1 END) AS current_tx_count,
                COALESCE(MAX(CASE WHEN DATE_FORMAT(expense_date, '%Y-%m') = ? THEN amount END), 0) AS max_single_expense
             FROM expenses
             WHERE user_id = ?
               AND DATE_FORMAT(expense_date, '%Y-%m') IN (?, ?)`,
            [month, prevMonth, month, month, userId, month, prevMonth]
        ),
        db.query(
            `SELECT
                COALESCE(SUM(CASE WHEN DATE_FORMAT(income_date, '%Y-%m') = ? THEN amount ELSE 0 END), 0) AS current_income,
                COALESCE(SUM(CASE WHEN DATE_FORMAT(income_date, '%Y-%m') = ? THEN amount ELSE 0 END), 0) AS prev_income
             FROM incomes
             WHERE user_id = ?
               AND DATE_FORMAT(income_date, '%Y-%m') IN (?, ?)`,
            [month, prevMonth, userId, month, prevMonth]
        ),
        db.query(
            `SELECT monthly_limit FROM budgets WHERE user_id = ? AND month = ?`,
            [userId, month]
        ),
        db.query(
            `SELECT
                COALESCE(c.name, 'Uncategorized') AS category_name,
                COALESCE(SUM(CASE WHEN DATE_FORMAT(e.expense_date, '%Y-%m') = ? THEN e.amount ELSE 0 END), 0) AS current_total,
                COALESCE(SUM(CASE WHEN DATE_FORMAT(e.expense_date, '%Y-%m') = ? THEN e.amount ELSE 0 END), 0) AS prev_total
             FROM expenses e
             LEFT JOIN categories c ON e.category_id = c.id
             WHERE e.user_id = ?
               AND DATE_FORMAT(e.expense_date, '%Y-%m') IN (?, ?)
             GROUP BY COALESCE(c.name, 'Uncategorized')
             ORDER BY current_total DESC, prev_total DESC`,
            [month, prevMonth, userId, month, prevMonth]
        ),
        db.query(
            `SELECT
                DAYOFWEEK(expense_date) AS dow,
                COALESCE(SUM(amount), 0) AS total,
                COUNT(*) AS tx_count
             FROM expenses
             WHERE user_id = ?
               AND DATE_FORMAT(expense_date, '%Y-%m') = ?
             GROUP BY DAYOFWEEK(expense_date)`,
            [userId, month]
        ),
        db.query(
            `SELECT
                COALESCE(a.name, 'Unassigned') AS account_name,
                COALESCE(a.type, 'other') AS account_type,
                COALESCE(SUM(e.amount), 0) AS total,
                COUNT(*) AS tx_count
             FROM expenses e
             LEFT JOIN payment_accounts a ON e.account_id = a.id
             WHERE e.user_id = ?
               AND DATE_FORMAT(e.expense_date, '%Y-%m') = ?
             GROUP BY COALESCE(a.name, 'Unassigned'), COALESCE(a.type, 'other')
             ORDER BY total DESC`,
            [userId, month]
        ),
        db.query(
            `SELECT amount, frequency, interval_count, next_due_date, is_active
             FROM recurring_expenses
             WHERE user_id = ? AND is_active = 1`,
            [userId]
        ),
        db.query(
            `SELECT target_amount, saved_amount, status FROM savings_goals WHERE user_id = ?`,
            [userId]
        ),
        db.query(
            `SELECT
                cb.monthly_limit,
                c.name AS category_name,
                COALESCE(SUM(e.amount), 0) AS spent
             FROM category_budgets cb
             JOIN categories c ON c.id = cb.category_id
             LEFT JOIN expenses e
                ON e.user_id = cb.user_id
               AND e.category_id = cb.category_id
               AND DATE_FORMAT(e.expense_date, '%Y-%m') = cb.month
             WHERE cb.user_id = ? AND cb.month = ?
             GROUP BY cb.id, cb.monthly_limit, c.name`,
            [userId, month]
        ),
    ]);

    const currentSpend = Number(expSummaryRows[0]?.current_spend || 0);
    const prevSpend = Number(expSummaryRows[0]?.prev_spend || 0);
    const currentTxCount = Number(expSummaryRows[0]?.current_tx_count || 0);
    const maxSingleExpense = Number(expSummaryRows[0]?.max_single_expense || 0);

    const currentIncome = Number(incSummaryRows[0]?.current_income || 0);
    const prevIncome = Number(incSummaryRows[0]?.prev_income || 0);
    const budgetLimit = Number(budgetRows[0]?.monthly_limit || 0);

    const spendDelta = currentSpend - prevSpend;
    const spendDeltaPct =
        prevSpend > 0 ? Number(((spendDelta / prevSpend) * 100).toFixed(1)) : null;

    const savingsRate =
        currentIncome > 0
            ? Number((((currentIncome - currentSpend) / currentIncome) * 100).toFixed(1))
            : null;

    const avgDailySpend =
        daysElapsed > 0 ? Number((currentSpend / daysElapsed).toFixed(2)) : 0;

    // Include remaining scheduled recurring bills due within this month
    const upcomingRecurringThisMonth = recurringRows
        .filter((r) => {
            if (!r.next_due_date) return false;
            const dueStr =
                typeof r.next_due_date === "string"
                    ? r.next_due_date.slice(0, 10)
                    : new Date(r.next_due_date).toISOString().slice(0, 10);
            return dueStr.slice(0, 7) === month;
        })
        .reduce((sum, r) => sum + Number(r.amount || 0), 0);

    const projectedSpend = isCurrentMonth
        ? Number((currentSpend + avgDailySpend * daysRemaining + upcomingRecurringThisMonth).toFixed(2))
        : currentSpend;

    const recommendedDailyCap =
        budgetLimit > 0 && daysRemaining > 0
            ? Number((Math.max(budgetLimit - currentSpend, 0) / daysRemaining).toFixed(2))
            : null;

    // Monthly recurring commitment normalized
    const monthlyRecurringCommitment = recurringRows.reduce((sum, r) => {
        const amt = Number(r.amount || 0);
        const interval = Math.max(Number(r.interval_count) || 1, 1);
        if (r.frequency === "daily") return sum + (amt * 30.4375) / interval;
        if (r.frequency === "weekly") return sum + (amt * 4.34524) / interval;
        if (r.frequency === "yearly") return sum + amt / (12 * interval);
        return sum + amt / interval;
    }, 0);

    // Day-of-week distribution (Sun=1..Sat=7 in MySQL DAYOFWEEK)
    const dowMap = new Map();
    dayOfWeekRows.forEach((row) => {
        dowMap.set(Number(row.dow), {
            total: Number(row.total || 0),
            tx_count: Number(row.tx_count || 0),
        });
    });

    const weekdayPattern = [2, 3, 4, 5, 6, 7, 1].map((dowNum) => {
        const stats = dowMap.get(dowNum) || { total: 0, tx_count: 0 };
        return {
            day: DAY_NAMES[dowNum - 1],
            total: stats.total,
            tx_count: stats.tx_count,
            is_weekend: dowNum === 1 || dowNum === 7,
        };
    });

    let peakDay = null;
    weekdayPattern.forEach((d) => {
        if (d.total > 0 && (!peakDay || d.total > peakDay.total)) {
            peakDay = d;
        }
    });

    const weekendSpend = weekdayPattern
        .filter((d) => d.is_weekend)
        .reduce((s, d) => s + d.total, 0);
    const weekdaySpend = currentSpend - weekendSpend;
    const weekendSharePct =
        currentSpend > 0 ? Number(((weekendSpend / currentSpend) * 100).toFixed(1)) : 0;

    // Category MoM comparison
    const categoryComparison = catComparisonRows.map((row) => {
        const curr = Number(row.current_total || 0);
        const prev = Number(row.prev_total || 0);
        const diff = curr - prev;
        const pct = prev > 0 ? Number(((diff / prev) * 100).toFixed(1)) : null;
        return {
            category: row.category_name,
            current: curr,
            previous: prev,
            diff: Number(diff.toFixed(2)),
            change_pct: pct,
        };
    });

    const topSpikes = categoryComparison
        .filter((c) => c.current > 0 && c.diff > 0)
        .sort((a, b) => b.diff - a.diff);

    const topSavingsCats = categoryComparison
        .filter((c) => c.diff < 0)
        .sort((a, b) => a.diff - b.diff);

    // Financial Health Score (0-100 across 4 pillars, 25 pts each)
    let savingsScore = 12;
    if (currentIncome > 0) {
        if (savingsRate >= 30) savingsScore = 25;
        else if (savingsRate >= 20) savingsScore = 21;
        else if (savingsRate >= 10) savingsScore = 16;
        else if (savingsRate >= 0) savingsScore = 10;
        else savingsScore = 3;
    }

    let budgetScore = 15;
    if (budgetLimit > 0) {
        const ratio = currentSpend / budgetLimit;
        if (ratio <= 0.75) budgetScore = 25;
        else if (ratio <= 0.9) budgetScore = 21;
        else if (ratio <= 1.0) budgetScore = 15;
        else if (ratio <= 1.2) budgetScore = 8;
        else budgetScore = 2;
    }

    const overCatBudgets = catBudgetRows.filter(
        (cb) => Number(cb.spent) > Number(cb.monthly_limit)
    );
    if (overCatBudgets.length > 0) {
        budgetScore = Math.max(budgetScore - overCatBudgets.length * 3, 0);
    }

    let fixedCostScore = 20;
    const referenceBase = currentIncome > 0 ? currentIncome : budgetLimit;
    if (referenceBase > 0) {
        const fixedRatio = monthlyRecurringCommitment / referenceBase;
        if (fixedRatio <= 0.35) fixedCostScore = 25;
        else if (fixedRatio <= 0.5) fixedCostScore = 19;
        else if (fixedRatio <= 0.7) fixedCostScore = 12;
        else fixedCostScore = 5;
    }

    let goalScore = 12;
    if (goalRows.length > 0) {
        const totalGoalTarget = goalRows.reduce((s, g) => s + Number(g.target_amount || 0), 0);
        const totalGoalSaved = goalRows.reduce((s, g) => s + Number(g.saved_amount || 0), 0);
        const goalPct = totalGoalTarget > 0 ? totalGoalSaved / totalGoalTarget : 0;
        goalScore = Math.min(Math.round(10 + goalPct * 15), 25);
    }

    const healthScore = Math.min(
        Math.max(savingsScore + budgetScore + fixedCostScore + goalScore, 0),
        100
    );
    const healthGrade =
        healthScore >= 85
            ? "Excellent"
            : healthScore >= 65
              ? "Good"
              : healthScore >= 45
                ? "Needs Attention"
                : "Critical";

    // Generate prioritized actionable insights
    const insights = [];

    if (budgetLimit > 0 && isCurrentMonth && projectedSpend > budgetLimit) {
        const overage = projectedSpend - budgetLimit;
        insights.push({
            id: "forecast-overbudget",
            severity: currentSpend > budgetLimit ? "danger" : "warning",
            title:
                currentSpend > budgetLimit
                    ? "Monthly budget already exceeded"
                    : "Projected to exceed monthly budget",
            description:
                currentSpend > budgetLimit
                    ? `You have spent ₹${Math.round(currentSpend - budgetLimit).toLocaleString("en-IN")} over your budget limit.`
                    : `At ₹${Math.round(avgDailySpend).toLocaleString("en-IN")}/day, month-end spend may reach ₹${Math.round(projectedSpend).toLocaleString("en-IN")} (₹${Math.round(overage).toLocaleString("en-IN")} over budget).`,
            metric: recommendedDailyCap !== null ? `Keep under ₹${Math.round(recommendedDailyCap).toLocaleString("en-IN")}/day` : "Over limit",
        });
    } else if (budgetLimit > 0 && currentSpend <= budgetLimit && currentSpend > 0) {
        insights.push({
            id: "budget-on-track",
            severity: "success",
            title: "Budget pacing looks healthy",
            description: `You still have ₹${Math.round(budgetLimit - currentSpend).toLocaleString("en-IN")} left in your monthly budget.${recommendedDailyCap ? ` Safe daily pace: ₹${Math.round(recommendedDailyCap).toLocaleString("en-IN")}/day.` : ""}`,
            metric: `${Math.round((currentSpend / budgetLimit) * 100)}% used`,
        });
    }

    if (topSpikes.length > 0 && topSpikes[0].previous > 0 && topSpikes[0].change_pct >= 15) {
        const spike = topSpikes[0];
        insights.push({
            id: "category-spike",
            severity: "warning",
            title: `${spike.category} spending jumped +${spike.change_pct}%`,
            description: `You spent ₹${Math.round(spike.current).toLocaleString("en-IN")} on ${spike.category} vs ₹${Math.round(spike.previous).toLocaleString("en-IN")} last month.`,
            metric: `+₹${Math.round(spike.diff).toLocaleString("en-IN")}`,
        });
    }

    if (topSavingsCats.length > 0 && Math.abs(topSavingsCats[0].diff) >= 200) {
        const savedCat = topSavingsCats[0];
        insights.push({
            id: "category-drop",
            severity: "success",
            title: `Saved more on ${savedCat.category}`,
            description: `${savedCat.category} expenses dropped by ₹${Math.round(Math.abs(savedCat.diff)).toLocaleString("en-IN")} compared to last month.`,
            metric: savedCat.change_pct !== null ? `${savedCat.change_pct}%` : "Lower",
        });
    }

    if (savingsRate !== null) {
        if (savingsRate >= 25) {
            insights.push({
                id: "strong-savings-rate",
                severity: "success",
                title: `Strong ${savingsRate}% savings rate`,
                description: `You retained ₹${Math.round(currentIncome - currentSpend).toLocaleString("en-IN")} from your ₹${Math.round(currentIncome).toLocaleString("en-IN")} income this month.`,
                metric: `${savingsRate}% saved`,
            });
        } else if (savingsRate < 10) {
            insights.push({
                id: "low-savings-rate",
                severity: savingsRate < 0 ? "danger" : "warning",
                title: savingsRate < 0 ? "Expenses exceed income this month" : "Low monthly savings margin",
                description: `Savings rate is ${savingsRate}%. Consider trimming discretionary categories or moving surplus into Goals.`,
                metric: `${savingsRate}% rate`,
            });
        }
    }

    if (peakDay) {
        insights.push({
            id: "peak-day",
            severity: "info",
            title: `${peakDay.day} is your highest spending day`,
            description: `You spent ₹${Math.round(peakDay.total).toLocaleString("en-IN")} across ${peakDay.tx_count} transactions on ${peakDay.day}s (${weekendSharePct}% of spend on weekends).`,
            metric: `${weekendSharePct}% weekend`,
        });
    }

    if (overCatBudgets.length > 0) {
        insights.push({
            id: "cat-budget-breach",
            severity: "danger",
            title: `${overCatBudgets.length} category budget${overCatBudgets.length > 1 ? "s" : ""} exceeded`,
            description: `Over-limit categories: ${overCatBudgets.map((c) => c.category_name).join(", ")}.`,
            metric: "Action needed",
        });
    }

    return {
        month,
        prev_month: prevMonth,
        overview: {
            current_spend: currentSpend,
            prev_spend: prevSpend,
            spend_delta: Number(spendDelta.toFixed(2)),
            spend_delta_pct: spendDeltaPct,
            current_income: currentIncome,
            prev_income: prevIncome,
            savings_rate: savingsRate,
            budget_limit: budgetLimit,
            tx_count: currentTxCount,
            avg_tx_amount: currentTxCount > 0 ? Number((currentSpend / currentTxCount).toFixed(2)) : 0,
            max_single_expense: maxSingleExpense,
            avg_daily_spend: avgDailySpend,
            projected_spend: projectedSpend,
            upcoming_recurring_this_month: Number(upcomingRecurringThisMonth.toFixed(2)),
            recommended_daily_cap: recommendedDailyCap,
            monthly_recurring_commitment: Number(monthlyRecurringCommitment.toFixed(2)),
            days_elapsed: daysElapsed,
            days_remaining: daysRemaining,
            total_days: totalDays,
            peak_day: peakDay,
            weekend_spend: Number(weekendSpend.toFixed(2)),
            weekday_spend: Number(weekdaySpend.toFixed(2)),
            weekend_share_pct: weekendSharePct,
        },
        health: {
            score: healthScore,
            grade: healthGrade,
            pillars: [
                { key: "savings", label: "Savings Rate", score: savingsScore, max: 25 },
                { key: "budget", label: "Budget Control", score: budgetScore, max: 25 },
                { key: "fixed", label: "Fixed Cost Load", score: fixedCostScore, max: 25 },
                { key: "goals", label: "Goal Progress", score: goalScore, max: 25 },
            ],
        },
        weekday_pattern: weekdayPattern,
        category_comparison: categoryComparison,
        payment_modes: paymentModeRows.map((p) => ({
            name: p.account_name,
            type: p.account_type,
            total: Number(p.total || 0),
            tx_count: Number(p.tx_count || 0),
        })),
        insights,
    };
};

module.exports = {
    computeInsightsForUser,
};
