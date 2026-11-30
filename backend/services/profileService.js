const db = require("../config/db");
const { findUserById, updateUserName, updateUserPassword } = require("../models/userModel");
const {
    getActiveUserSessions,
    revokeAllUserRefreshTokens,
} = require("../models/tokenModel");
const { hashPassword, comparePassword } = require("../utils/hash");

const CURRENCY_LOCALE_MAP = {
    INR: "en-IN",
    USD: "en-US",
    EUR: "de-DE",
    GBP: "en-GB",
};

const createHttpError = (message, status = 400) => {
    const err = new Error(message);
    err.status = status;
    return err;
};

const getUserPreferences = async (userId) => {
    await db.ensureFeatureTables?.();

    const [rows] = await db.query(
        `SELECT * FROM user_preferences WHERE user_id = ?`,
        [userId]
    );

    if (rows.length === 0) {
        return {
            currency: "INR",
            locale: "en-IN",
            budget_alert_threshold: 80,
            email_alerts_enabled: false,
            weekly_digest_enabled: false,
        };
    }

    const row = rows[0];
    return {
        currency: row.currency || "INR",
        locale: row.locale || CURRENCY_LOCALE_MAP[row.currency] || "en-IN",
        budget_alert_threshold: Number(row.budget_alert_threshold || 80),
        email_alerts_enabled: Boolean(row.email_alerts_enabled),
        weekly_digest_enabled: Boolean(row.weekly_digest_enabled),
    };
};

const fetchProfile = async (userId) => {
    const user = await findUserById(userId);
    if (!user) {
        throw createHttpError("User not found", 404);
    }

    const [preferences, activeSessions] = await Promise.all([
        getUserPreferences(userId),
        getActiveUserSessions(userId),
    ]);

    return {
        user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            created_at: user.created_at,
        },
        preferences,
        sessions: {
            active_count: activeSessions.length,
            items: activeSessions.map((s) => ({
                id: s.id,
                created_at: s.created_at,
                expires_at: s.expires_at,
            })),
        },
    };
};

const updateProfileAndPreferences = async (userId, data) => {
    await db.ensureFeatureTables?.();

    const user = await findUserById(userId);
    if (!user) {
        throw createHttpError("User not found", 404);
    }

    const cleanName = String(data.name || user.name).trim();
    const currency = String(data.currency || "INR").toUpperCase();
    const locale = CURRENCY_LOCALE_MAP[currency] || "en-IN";
    const threshold =
        data.budgetAlertThreshold !== undefined
            ? Math.min(Math.max(Number(data.budgetAlertThreshold), 50), 99)
            : 80;
    const emailAlerts = data.emailAlertsEnabled ? 1 : 0;
    const weeklyDigest = data.weeklyDigestEnabled ? 1 : 0;

    await updateUserName(userId, cleanName);

    await db.query(
        `INSERT INTO user_preferences (
            user_id, currency, locale, budget_alert_threshold,
            email_alerts_enabled, weekly_digest_enabled
         ) VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
            currency = VALUES(currency),
            locale = VALUES(locale),
            budget_alert_threshold = VALUES(budget_alert_threshold),
            email_alerts_enabled = VALUES(email_alerts_enabled),
            weekly_digest_enabled = VALUES(weekly_digest_enabled)`,
        [userId, currency, locale, threshold, emailAlerts, weeklyDigest]
    );

    return fetchProfile(userId);
};

const changeUserPassword = async (userId, { currentPassword, newPassword }) => {
    const user = await findUserById(userId);
    if (!user) {
        throw createHttpError("User not found", 404);
    }

    const valid = await comparePassword(currentPassword, user.password);
    if (!valid) {
        throw createHttpError("Current password is incorrect", 400);
    }

    const hashed = await hashPassword(newPassword);
    await updateUserPassword(userId, hashed);

    return {
        success: true,
        message: "Password updated successfully",
    };
};

const revokeAllSessions = async (userId) => {
    await revokeAllUserRefreshTokens(userId);
    return {
        success: true,
        message: "All active refresh sessions revoked. Please log in again on other devices.",
    };
};

const exportFullUserBackup = async (userId) => {
    await db.ensureFeatureTables?.();
    const profile = await fetchProfile(userId);

    const [
        [categories],
        [accounts],
        [transfers],
        [expenses],
        [incomes],
        [budgets],
        [categoryBudgets],
        [recurring],
        [goals],
        [goalTransactions],
    ] = await Promise.all([
        db.query(`SELECT * FROM categories WHERE user_id = ?`, [userId]),
        db.query(`SELECT * FROM payment_accounts WHERE user_id = ?`, [userId]),
        db.query(`SELECT * FROM account_transfers WHERE user_id = ?`, [userId]),
        db.query(`SELECT * FROM expenses WHERE user_id = ? ORDER BY expense_date DESC`, [userId]),
        db.query(`SELECT * FROM incomes WHERE user_id = ? ORDER BY income_date DESC`, [userId]),
        db.query(`SELECT * FROM budgets WHERE user_id = ? ORDER BY month DESC`, [userId]),
        db.query(`SELECT * FROM category_budgets WHERE user_id = ? ORDER BY month DESC`, [userId]),
        db.query(`SELECT * FROM recurring_expenses WHERE user_id = ?`, [userId]),
        db.query(`SELECT * FROM savings_goals WHERE user_id = ?`, [userId]),
        db.query(`SELECT * FROM goal_transactions WHERE user_id = ? ORDER BY transaction_date DESC`, [userId]),
    ]);

    return {
        exported_at: new Date().toISOString(),
        version: "1.0",
        profile: profile.user,
        preferences: profile.preferences,
        categories,
        payment_accounts: accounts,
        account_transfers: transfers,
        expenses,
        incomes,
        budgets,
        category_budgets: categoryBudgets,
        recurring_expenses: recurring,
        savings_goals: goals,
        goal_transactions: goalTransactions,
    };
};

module.exports = {
    getUserPreferences,
    fetchProfile,
    updateProfileAndPreferences,
    changeUserPassword,
    revokeAllSessions,
    exportFullUserBackup,
};
