const db = require("../config/db");

const createGoal = async ({
    userId,
    title,
    category,
    targetAmount,
    savedAmount,
    targetDate,
    priority,
    color,
    status,
    note,
}) => {
    await db.ensureFeatureTables?.();

    const [result] = await db.query(
        `INSERT INTO savings_goals (
            user_id, title, category, target_amount, saved_amount,
            target_date, priority, color, status, note
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            userId,
            title,
            category || "General",
            Number(targetAmount),
            Number(savedAmount || 0),
            targetDate || null,
            priority || "medium",
            color || "emerald",
            status || "active",
            note || null,
        ]
    );

    return result;
};

const getGoalsByUser = async (userId) => {
    await db.ensureFeatureTables?.();

    const [rows] = await db.query(
        `SELECT *
         FROM savings_goals
         WHERE user_id = ?
         ORDER BY
            CASE status WHEN 'active' THEN 0 WHEN 'paused' THEN 1 ELSE 2 END,
            CASE priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END,
            id DESC`,
        [userId]
    );

    return rows;
};

const getGoalById = async (id, userId, { forUpdate = false, conn = db } = {}) => {
    await db.ensureFeatureTables?.();

    const [rows] = await conn.query(
        `SELECT * FROM savings_goals WHERE id = ? AND user_id = ?${forUpdate ? " FOR UPDATE" : ""}`,
        [id, userId]
    );

    return rows[0] || null;
};

const updateGoal = async (
    id,
    userId,
    { title, category, targetAmount, targetDate, priority, color, status, note }
) => {
    await db.ensureFeatureTables?.();

    const [result] = await db.query(
        `UPDATE savings_goals
         SET title = ?,
             category = ?,
             target_amount = ?,
             target_date = ?,
             priority = ?,
             color = ?,
             status = ?,
             note = ?
         WHERE id = ? AND user_id = ?`,
        [
            title,
            category || "General",
            Number(targetAmount),
            targetDate || null,
            priority || "medium",
            color || "emerald",
            status || "active",
            note || null,
            id,
            userId,
        ]
    );

    return result;
};

const updateGoalSavedAndStatus = async (id, userId, savedAmount, status, conn = db) => {
    const [result] = await conn.query(
        `UPDATE savings_goals
         SET saved_amount = ?, status = ?
         WHERE id = ? AND user_id = ?`,
        [Number(savedAmount), status, id, userId]
    );
    return result;
};

const deleteGoal = async (id, userId) => {
    await db.ensureFeatureTables?.();
    const [result] = await db.query(
        `DELETE FROM savings_goals WHERE id = ? AND user_id = ?`,
        [id, userId]
    );
    return result;
};

const insertGoalTransaction = async (
    {
        userId,
        goalId,
        accountId,
        type,
        amount,
        transactionDate,
        note,
    },
    conn = db
) => {
    await db.ensureFeatureTables?.();
    const [result] = await conn.query(
        `INSERT INTO goal_transactions (
            user_id, goal_id, account_id, type, amount, transaction_date, note
         ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
            userId,
            goalId,
            accountId || null,
            type,
            Number(amount),
            transactionDate,
            note || null,
        ]
    );
    return result;
};

const getGoalTransactionsByGoal = async (goalId, userId, limit = 100) => {
    await db.ensureFeatureTables?.();
    const [rows] = await db.query(
        `SELECT gt.*, a.name AS account_name
         FROM goal_transactions gt
         LEFT JOIN payment_accounts a ON gt.account_id = a.id
         WHERE gt.goal_id = ? AND gt.user_id = ?
         ORDER BY gt.transaction_date DESC, gt.id DESC
         LIMIT ?`,
        [goalId, userId, Number(limit) || 100]
    );
    return rows;
};

const getAllGoalTransactionsForUser = async (userId) => {
    await db.ensureFeatureTables?.();
    const [rows] = await db.query(
        `SELECT gt.*, a.name AS account_name
         FROM goal_transactions gt
         LEFT JOIN payment_accounts a ON gt.account_id = a.id
         WHERE gt.user_id = ?
         ORDER BY gt.transaction_date DESC, gt.id DESC`,
        [userId]
    );
    return rows;
};

const getGoalTransactionById = async (txId, goalId, userId, conn = db) => {
    await db.ensureFeatureTables?.();
    const [rows] = await conn.query(
        `SELECT * FROM goal_transactions WHERE id = ? AND goal_id = ? AND user_id = ?`,
        [txId, goalId, userId]
    );
    return rows[0] || null;
};

const deleteGoalTransaction = async (txId, goalId, userId, conn = db) => {
    await db.ensureFeatureTables?.();
    const [result] = await conn.query(
        `DELETE FROM goal_transactions WHERE id = ? AND goal_id = ? AND user_id = ?`,
        [txId, goalId, userId]
    );
    return result;
};

const computeGoalLedgerSum = async (goalId, userId, conn = db) => {
    const [rows] = await conn.query(
        `SELECT COALESCE(SUM(CASE WHEN type = 'deposit' THEN amount ELSE -amount END), 0) AS net_saved
         FROM goal_transactions
         WHERE goal_id = ? AND user_id = ?`,
        [goalId, userId]
    );
    return Number(rows[0]?.net_saved || 0);
};

module.exports = {
    createGoal,
    getGoalsByUser,
    getGoalById,
    updateGoal,
    updateGoalSavedAndStatus,
    deleteGoal,
    insertGoalTransaction,
    getGoalTransactionsByGoal,
    getAllGoalTransactionsForUser,
    getGoalTransactionById,
    deleteGoalTransaction,
    computeGoalLedgerSum,
};
