const db = require('../config/db');

// 🧮 TOTAL + MONTHLY EXPENSE & INCOME (NULL SAFE)
const getDashboardSummary = async (userId) => {
    await db.ensureFeatureTables?.();
    const expenseQuery = `
        SELECT 
            COALESCE(SUM(amount), 0) AS total_expense,
            COALESCE(SUM(CASE 
                WHEN MONTH(expense_date) = MONTH(CURRENT_DATE())
                AND YEAR(expense_date) = YEAR(CURRENT_DATE())
                THEN amount ELSE 0 END), 0) AS monthly_expense,
            COALESCE(SUM(CASE 
                WHEN expense_date = CURRENT_DATE()
                THEN amount ELSE 0 END), 0) AS today_expense
        FROM expenses
        WHERE user_id = ?
    `;

    const incomeQuery = `
        SELECT 
            COALESCE(SUM(amount), 0) AS total_income,
            COALESCE(SUM(CASE 
                WHEN MONTH(income_date) = MONTH(CURRENT_DATE())
                AND YEAR(income_date) = YEAR(CURRENT_DATE())
                THEN amount ELSE 0 END), 0) AS monthly_income
        FROM incomes
        WHERE user_id = ?
    `;

    const [[expRows], [incRows]] = await Promise.all([
        db.query(expenseQuery, [userId]),
        db.query(incomeQuery, [userId]),
    ]);

    const totalExpense = Number(expRows[0]?.total_expense ?? 0);
    const monthlyExpense = Number(expRows[0]?.monthly_expense ?? 0);
    const todayExpense = Number(expRows[0]?.today_expense ?? 0);
    const totalIncome = Number(incRows[0]?.total_income ?? 0);
    const monthlyIncome = Number(incRows[0]?.monthly_income ?? 0);

    return {
        total_expense: totalExpense,
        monthly_expense: monthlyExpense,
        today_expense: todayExpense,
        total_income: totalIncome,
        monthly_income: monthlyIncome,
        net_balance: totalIncome - totalExpense,
        monthly_net_cashflow: monthlyIncome - monthlyExpense,
    };
};

// 📊 CATEGORY BREAKDOWN (NULL SAFE)
const getCategoryBreakdown = async (userId) => {
    const query = `
        SELECT 
            c.name, 
            COALESCE(SUM(e.amount), 0) AS total
        FROM expenses e
        JOIN categories c ON e.category_id = c.id
        WHERE e.user_id = ?
        GROUP BY c.name
    `;

    const [rows] = await db.query(query, [userId]);
    return rows;
};

// 🆕 RECENT TRANSACTIONS
const getRecentExpenses = async (userId) => {
    const query = `
        SELECT 
            e.id,
            e.amount,
            e.note,
            e.expense_date,
            c.name AS category_name,
            a.name AS account_name
        FROM expenses e
        LEFT JOIN categories c ON e.category_id = c.id
        LEFT JOIN payment_accounts a ON e.account_id = a.id
        WHERE e.user_id = ?
        ORDER BY e.expense_date DESC, e.id DESC
        LIMIT 5
    `;

    const [rows] = await db.query(query, [userId]);
    return rows;
};

// 📊 MONTHLY GRAPH DATA (EXPENSE, INCOME, BUDGET & CASHFLOW)
const getMonthlyData = async (userId) => {
    const query = `
        SELECT 
            all_months.month,
            COALESCE(exp_m.total_expense, 0) AS total,
            COALESCE(inc_m.total_income, 0) AS income,
            COALESCE(b.monthly_limit, 0) AS budget,
            CASE 
                WHEN COALESCE(b.monthly_limit, 0) > 0 
                THEN (b.monthly_limit - COALESCE(exp_m.total_expense, 0))
                ELSE 0 
            END AS savings,
            (COALESCE(inc_m.total_income, 0) - COALESCE(exp_m.total_expense, 0)) AS net_cashflow
        FROM (
            SELECT DISTINCT DATE_FORMAT(expense_date, '%Y-%m') AS month FROM expenses WHERE user_id = ?
            UNION
            SELECT DISTINCT DATE_FORMAT(income_date, '%Y-%m') AS month FROM incomes WHERE user_id = ?
            UNION
            SELECT DISTINCT month FROM budgets WHERE user_id = ?
        ) all_months
        LEFT JOIN (
            SELECT DATE_FORMAT(expense_date, '%Y-%m') AS month, SUM(amount) AS total_expense
            FROM expenses
            WHERE user_id = ?
            GROUP BY DATE_FORMAT(expense_date, '%Y-%m')
        ) exp_m ON exp_m.month = all_months.month
        LEFT JOIN (
            SELECT DATE_FORMAT(income_date, '%Y-%m') AS month, SUM(amount) AS total_income
            FROM incomes
            WHERE user_id = ?
            GROUP BY DATE_FORMAT(income_date, '%Y-%m')
        ) inc_m ON inc_m.month = all_months.month
        LEFT JOIN budgets b ON b.month = all_months.month AND b.user_id = ?
        ORDER BY all_months.month ASC
    `;

    const [rows] = await db.query(query, [userId, userId, userId, userId, userId, userId]);
    return rows;
};

module.exports = {
    getDashboardSummary,
    getCategoryBreakdown,
    getRecentExpenses,
    getMonthlyData
};