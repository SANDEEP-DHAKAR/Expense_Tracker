const db = require("../config/db");
const { createNotification } = require("./notificationService");
const { getUserPreferences } = require("./profileService");
const { findUserById } = require("../models/userModel");
const { sendBudgetAlertEmail } = require("../utils/sendEmail");

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const getBudgetStatus = async (userId, month = new Date().toISOString().slice(0, 7)) => {
    const [budgetRows] = await db.query(
        `SELECT monthly_limit FROM budgets WHERE user_id = ? AND month = ?`,
        [userId, month]
    );

    let budget = Number(budgetRows[0]?.monthly_limit || 0);
    let isInherited = false;

    if (budgetRows.length === 0) {
        const [previousBudget] = await db.query(
            `SELECT monthly_limit FROM budgets WHERE user_id = ? AND month <= ? ORDER BY month DESC LIMIT 1`,
            [userId, month]
        );
        budget = Number(previousBudget[0]?.monthly_limit || 0);
        isInherited = budget > 0;
    }

    const [expenseRows] = await db.query(
        `SELECT COALESCE(SUM(amount), 0) AS total_spent
         FROM expenses
         WHERE user_id = ?
         AND DATE_FORMAT(expense_date, '%Y-%m') = ?`,
        [userId, month]
    );

    const spent = Number(expenseRows[0]?.total_spent || 0);
    const remaining = budget - spent;
    const percentage = budget > 0 ? (spent / budget) * 100 : 0;
    const status = remaining < 0 ? "over" : "safe";

    let alert = null;

    const prefs = await getUserPreferences(userId).catch(() => ({
        budget_alert_threshold: 80,
        email_alerts_enabled: false,
    }));
    const warnPct = Number(prefs?.budget_alert_threshold || 80);

    if (budget > 0) {
        if (percentage >= 100) {
            alert = {
                type: "danger",
                message: "Budget exceeded 💀"
            };
        } else if (percentage >= warnPct) {
            alert = {
                type: "warning",
                message: `${warnPct}% budget used ⚠️`
            };
        }
    }

    return {
        budget,
        spent,
        remaining,
        status,
        used_percentage: Number(percentage.toFixed(2)),
        is_inherited: isInherited,
        alert
    };
};

const setBudget = async (userId, monthly_limit, month) => {
    if (!monthly_limit || Number(monthly_limit) <= 0) {
        const error = new Error("Valid monthly_limit is required");
        error.status = 400;
        throw error;
    }

    const monthRegex = /^\d{4}-(0[1-9]|1[0-2])$/;
    if (!month || !monthRegex.test(month)) {
        const error = new Error("Month is required in YYYY-MM format");
        error.status = 400;
        throw error;
    }

    const query = `
        INSERT INTO budgets (user_id, monthly_limit, month)
        VALUES (?, ?, ?)
        ON DUPLICATE KEY UPDATE monthly_limit = ?
    `;

    await db.query(query, [userId, monthly_limit, month, monthly_limit]);

    return {
        success: true,
        month,
        monthly_limit: Number(monthly_limit)
    };
};

const getBudgetHistory = async (userId, page = 1, limit = 12) => {
    const pageNumber = Number(page) >= 1 ? Number(page) : 1;
    const pageSize = Math.min(Math.max(Number(limit) || 12, 1), 50);
    const offset = (pageNumber - 1) * pageSize;

    const [rows] = await db.query(
        `SELECT 
            all_months.month,
            COALESCE(b.monthly_limit, 0) AS monthly_limit,
            COALESCE(SUM(e.amount), 0) AS spent,
            CASE 
                WHEN COALESCE(b.monthly_limit, 0) > 0 
                THEN (b.monthly_limit - COALESCE(SUM(e.amount), 0))
                ELSE 0 
            END AS savings,
            CASE 
                WHEN COALESCE(b.monthly_limit, 0) > 0 
                THEN ROUND((COALESCE(SUM(e.amount), 0) / b.monthly_limit) * 100, 1)
                ELSE 0 
            END AS used_percentage,
         b.created_at
     FROM (
        SELECT DISTINCT month FROM budgets WHERE user_id = ?
        UNION
        SELECT DISTINCT DATE_FORMAT(expense_date, '%Y-%m') AS month FROM expenses WHERE user_id = ?
     ) all_months
     LEFT JOIN budgets b ON b.month = all_months.month AND b.user_id = ?
     LEFT JOIN expenses e ON DATE_FORMAT(e.expense_date, '%Y-%m') = all_months.month AND e.user_id = ?
     GROUP BY all_months.month, b.monthly_limit, b.created_at
     ORDER BY all_months.month DESC
         LIMIT ? OFFSET ?`,
        [userId, userId, userId, userId, pageSize, offset]
    );

    const [countRows] = await db.query(
        `SELECT COUNT(*) AS total FROM (
            SELECT DISTINCT month FROM budgets WHERE user_id = ?
            UNION
            SELECT DISTINCT DATE_FORMAT(expense_date, '%Y-%m') AS month FROM expenses WHERE user_id = ?
         ) t`,
        [userId, userId]
    );

    return {
        data: rows,
        total: countRows[0]?.total || 0,
        page: pageNumber,
        limit: pageSize
    };
};

const ensureMonthlyBudget = async (userId, month) => {
    const [currentBudget] = await db.query(
        `SELECT monthly_limit FROM budgets WHERE user_id = ? AND month = ?`,
        [userId, month]
    );

    if (currentBudget.length > 0) {
        return Number(currentBudget[0].monthly_limit);
    }

    const [previousBudget] = await db.query(
        `SELECT monthly_limit FROM budgets WHERE user_id = ? ORDER BY month DESC LIMIT 1`,
        [userId]
    );

    const monthly_limit = Number(previousBudget[0]?.monthly_limit || 0);

    if (monthly_limit > 0) {
        await db.query(
            `INSERT INTO budgets (user_id, monthly_limit, month)
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE monthly_limit = VALUES(monthly_limit)`,
            [userId, monthly_limit, month]
        );
    }

    return monthly_limit;
};

const getCategoryBudgets = async (userId, month = new Date().toISOString().slice(0, 7)) => {
    await db.ensureFeatureTables?.();

    if (!MONTH_REGEX.test(month)) {
        const error = new Error("Month must be in YYYY-MM format");
        error.status = 400;
        throw error;
    }

    const [rows] = await db.query(
        `SELECT
            cb.id,
            cb.category_id,
            c.name AS category_name,
            cb.month,
            cb.monthly_limit,
            COALESCE(exp_cat.spent, 0) AS spent
         FROM category_budgets cb
         JOIN categories c ON c.id = cb.category_id
         LEFT JOIN (
            SELECT category_id, SUM(amount) AS spent
            FROM expenses
            WHERE user_id = ? AND DATE_FORMAT(expense_date, '%Y-%m') = ?
            GROUP BY category_id
         ) exp_cat ON exp_cat.category_id = cb.category_id
         WHERE cb.user_id = ? AND cb.month = ?
         ORDER BY c.name ASC`,
        [userId, month, userId, month]
    );

    const items = rows.map((row) => {
        const limit = Number(row.monthly_limit || 0);
        const spent = Number(row.spent || 0);
        const remaining = limit - spent;
        const usedPercentage = limit > 0 ? Number(((spent / limit) * 100).toFixed(1)) : 0;
        const status = spent > limit ? "over" : usedPercentage >= 80 ? "warning" : "safe";

        return {
            id: row.id,
            category_id: row.category_id,
            category_name: row.category_name,
            month: row.month,
            monthly_limit: limit,
            spent,
            remaining,
            used_percentage: usedPercentage,
            status,
        };
    });

    const totalAllocated = items.reduce((acc, item) => acc + item.monthly_limit, 0);
    const totalSpent = items.reduce((acc, item) => acc + item.spent, 0);

    return {
        month,
        items,
        summary: {
            count: items.length,
            total_allocated: totalAllocated,
            total_spent: totalSpent,
            over_count: items.filter((item) => item.status === "over").length,
        },
    };
};

const setCategoryBudget = async (userId, categoryId, monthly_limit, month) => {
    await db.ensureFeatureTables?.();

    const parsedCatId = Number(categoryId);
    const parsedLimit = Number(monthly_limit);

    if (!parsedCatId || !Number.isInteger(parsedCatId) || parsedCatId <= 0) {
        const error = new Error("Valid categoryId is required");
        error.status = 400;
        throw error;
    }
    if (!parsedLimit || parsedLimit <= 0) {
        const error = new Error("Valid monthly_limit is required");
        error.status = 400;
        throw error;
    }
    if (!month || !MONTH_REGEX.test(month)) {
        const error = new Error("Month is required in YYYY-MM format");
        error.status = 400;
        throw error;
    }

    const [catRows] = await db.query(
        `SELECT id, name FROM categories WHERE id = ? AND (user_id IS NULL OR user_id = ?)`,
        [parsedCatId, userId]
    );
    if (catRows.length === 0) {
        const error = new Error("Category not found");
        error.status = 404;
        throw error;
    }

    await db.query(
        `INSERT INTO category_budgets (user_id, category_id, month, monthly_limit)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE monthly_limit = ?`,
        [userId, parsedCatId, month, parsedLimit, parsedLimit]
    );

    return {
        success: true,
        category_id: parsedCatId,
        category_name: catRows[0].name,
        month,
        monthly_limit: parsedLimit,
    };
};

const deleteCategoryBudget = async (id, userId) => {
    await db.ensureFeatureTables?.();

    const [result] = await db.query(
        `DELETE FROM category_budgets WHERE id = ? AND user_id = ?`,
        [id, userId]
    );

    if (result.affectedRows === 0) {
        const error = new Error("Category budget not found");
        error.status = 404;
        throw error;
    }

    return {
        success: true,
        message: "Category budget deleted",
    };
};

const checkCategoryBudgetAlerts = async (userId, categoryId, monthKey, addedAmount) => {
    if (!categoryId || !monthKey || !Number(addedAmount)) return;
    await db.ensureFeatureTables?.();

    const [rows] = await db.query(
        `SELECT
            cb.monthly_limit,
            c.name AS category_name,
            COALESCE(SUM(e.amount), 0) AS total_spent
         FROM category_budgets cb
         JOIN categories c ON c.id = cb.category_id
         LEFT JOIN expenses e
            ON e.user_id = cb.user_id
            AND e.category_id = cb.category_id
            AND DATE_FORMAT(e.expense_date, '%Y-%m') = cb.month
         WHERE cb.user_id = ? AND cb.category_id = ? AND cb.month = ?
         GROUP BY cb.monthly_limit, c.name`,
        [userId, categoryId, monthKey]
    );

    if (rows.length === 0) return;

    const limit = Number(rows[0].monthly_limit || 0);
    const spent = Number(rows[0].total_spent || 0);
    const categoryName = rows[0].category_name || "Category";
    if (limit <= 0) return;

    const prefs = await getUserPreferences(userId).catch(() => ({
        budget_alert_threshold: 80,
        email_alerts_enabled: false,
    }));
    const warnPct = Number(prefs?.budget_alert_threshold || 80);
    const warnRatio = Math.min(Math.max(warnPct / 100, 0.5), 0.99);

    const previousSpent = spent - Number(addedAmount);
    const thresholds = [warnRatio, 1.0];
    const triggered = [];

    thresholds.forEach((threshold) => {
        const previousCrossed = previousSpent >= limit * threshold;
        const currentlyCrossed = spent >= limit * threshold;

        if (!previousCrossed && currentlyCrossed) {
            const isExceeded = threshold === 1.0;
            const message = isExceeded
                ? `${categoryName} budget exceeded 100% 🚨`
                : `${categoryName} budget crossed ${warnPct}% ⚠️`;

            triggered.push({
                title: `${categoryName} Budget Alert`,
                message,
            });

            createNotification(
                userId,
                isExceeded ? "danger" : "warning",
                message
            ).catch(() => null);
        }
    });

    if (prefs?.email_alerts_enabled && triggered.length > 0) {
        findUserById(userId)
            .then((u) => {
                if (!u?.email) return;
                const latest = triggered[triggered.length - 1];
                return sendBudgetAlertEmail({
                    to: u.email,
                    userName: u.name,
                    title: latest.title,
                    message: `${latest.message} (Spent: ${spent} / Limit: ${limit})`,
                });
            })
            .catch(() => null);
    }
};

module.exports = {
    getBudgetStatus,
    setBudget,
    getBudgetHistory,
    ensureMonthlyBudget,
    getCategoryBudgets,
    setCategoryBudget,
    deleteCategoryBudget,
    checkCategoryBudgetAlerts
};