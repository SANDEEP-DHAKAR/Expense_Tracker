const db = require("../config/db");

const getAccountsWithBalances = async (userId) => {
    await db.ensureFeatureTables?.();

    const query = `
        SELECT
            a.id,
            a.user_id,
            a.name,
            a.type,
            a.opening_balance,
            a.credit_limit,
            a.color,
            a.is_default,
            a.created_at,
            COALESCE(exp_agg.total_spent, 0) AS total_spent,
            COALESCE(exp_agg.monthly_spent, 0) AS monthly_spent,
            COALESCE(inc_agg.total_income, 0) AS total_income,
            COALESCE(inc_agg.monthly_income, 0) AS monthly_income,
            COALESCE(tr_in_agg.total_in, 0) AS transfers_in,
            COALESCE(tr_out_agg.total_out, 0) AS transfers_out,
            COALESCE(goal_agg.goal_in, 0) AS goal_in,
            COALESCE(goal_agg.goal_out, 0) AS goal_out,
            COALESCE(split_agg.split_in, 0) AS split_in,
            COALESCE(split_agg.split_out, 0) AS split_out
        FROM payment_accounts a
        LEFT JOIN (
            SELECT
                account_id,
                SUM(amount) AS total_spent,
                SUM(CASE
                    WHEN MONTH(expense_date) = MONTH(CURRENT_DATE())
                     AND YEAR(expense_date) = YEAR(CURRENT_DATE())
                    THEN amount ELSE 0 END) AS monthly_spent
            FROM expenses
            WHERE user_id = ? AND account_id IS NOT NULL
            GROUP BY account_id
        ) exp_agg ON exp_agg.account_id = a.id
        LEFT JOIN (
            SELECT
                account_id,
                SUM(amount) AS total_income,
                SUM(CASE
                    WHEN MONTH(income_date) = MONTH(CURRENT_DATE())
                     AND YEAR(income_date) = YEAR(CURRENT_DATE())
                    THEN amount ELSE 0 END) AS monthly_income
            FROM incomes
            WHERE user_id = ? AND account_id IS NOT NULL
            GROUP BY account_id
        ) inc_agg ON inc_agg.account_id = a.id
        LEFT JOIN (
            SELECT to_account_id AS account_id, SUM(amount) AS total_in
            FROM account_transfers
            WHERE user_id = ?
            GROUP BY to_account_id
        ) tr_in_agg ON tr_in_agg.account_id = a.id
        LEFT JOIN (
            SELECT from_account_id AS account_id, SUM(amount) AS total_out
            FROM account_transfers
            WHERE user_id = ?
            GROUP BY from_account_id
        ) tr_out_agg ON tr_out_agg.account_id = a.id
        LEFT JOIN (
            SELECT
                account_id,
                SUM(CASE WHEN type = 'withdraw' THEN amount ELSE 0 END) AS goal_in,
                SUM(CASE WHEN type = 'deposit' THEN amount ELSE 0 END) AS goal_out
            FROM goal_transactions
            WHERE user_id = ? AND account_id IS NOT NULL
            GROUP BY account_id
        ) goal_agg ON goal_agg.account_id = a.id
        LEFT JOIN (
            SELECT
                account_id,
                SUM(CASE WHEN direction = 'received' THEN amount ELSE 0 END) AS split_in,
                SUM(CASE WHEN direction = 'paid' THEN amount ELSE 0 END) AS split_out
            FROM split_settlements
            WHERE user_id = ? AND account_id IS NOT NULL
            GROUP BY account_id
        ) split_agg ON split_agg.account_id = a.id
        WHERE a.user_id = ?
        ORDER BY a.is_default DESC, a.id ASC
    `;

    const [rows] = await db.query(query, [
        userId,
        userId,
        userId,
        userId,
        userId,
        userId,
        userId,
    ]);
    return rows;
};

const getAccountById = async (id, userId) => {
    await db.ensureFeatureTables?.();
    const [rows] = await db.query(
        `SELECT * FROM payment_accounts WHERE id = ? AND user_id = ?`,
        [id, userId]
    );
    return rows[0] || null;
};

const createAccount = async ({
    userId,
    name,
    type,
    openingBalance = 0,
    creditLimit = null,
    color = "emerald",
    isDefault = false,
}) => {
    await db.ensureFeatureTables?.();

    if (isDefault) {
        await db.query(
            `UPDATE payment_accounts SET is_default = 0 WHERE user_id = ?`,
            [userId]
        );
    }

    const [result] = await db.query(
        `INSERT INTO payment_accounts (
            user_id, name, type, opening_balance, credit_limit, color, is_default
         ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
            userId,
            name,
            type,
            Number(openingBalance || 0),
            creditLimit ? Number(creditLimit) : null,
            color || "emerald",
            isDefault ? 1 : 0,
        ]
    );

    return result;
};

const updateAccount = async (
    id,
    userId,
    { name, type, openingBalance, creditLimit, color, isDefault }
) => {
    await db.ensureFeatureTables?.();

    if (isDefault) {
        await db.query(
            `UPDATE payment_accounts SET is_default = 0 WHERE user_id = ? AND id <> ?`,
            [userId, id]
        );
    }

    const [result] = await db.query(
        `UPDATE payment_accounts
         SET name = ?,
             type = ?,
             opening_balance = ?,
             credit_limit = ?,
             color = ?,
             is_default = ?
         WHERE id = ? AND user_id = ?`,
        [
            name,
            type,
            Number(openingBalance || 0),
            creditLimit ? Number(creditLimit) : null,
            color || "emerald",
            isDefault ? 1 : 0,
            id,
            userId,
        ]
    );

    return result;
};

const setDefaultAccount = async (id, userId) => {
    await db.ensureFeatureTables?.();
    await db.query(`UPDATE payment_accounts SET is_default = 0 WHERE user_id = ?`, [userId]);
    const [result] = await db.query(
        `UPDATE payment_accounts SET is_default = 1 WHERE id = ? AND user_id = ?`,
        [id, userId]
    );
    return result;
};

const deleteAccount = async (id, userId) => {
    await db.ensureFeatureTables?.();

    await Promise.all([
        db.query(`UPDATE expenses SET account_id = NULL WHERE account_id = ? AND user_id = ?`, [id, userId]),
        db.query(`UPDATE incomes SET account_id = NULL WHERE account_id = ? AND user_id = ?`, [id, userId]),
        db.query(`UPDATE recurring_expenses SET account_id = NULL WHERE account_id = ? AND user_id = ?`, [id, userId]),
        db.query(`UPDATE goal_transactions SET account_id = NULL WHERE account_id = ? AND user_id = ?`, [id, userId]),
        db.query(`UPDATE split_settlements SET account_id = NULL WHERE account_id = ? AND user_id = ?`, [id, userId]),
        db.query(
            `DELETE FROM account_transfers WHERE user_id = ? AND (from_account_id = ? OR to_account_id = ?)`,
            [userId, id, id]
        ),
    ]);

    const [result] = await db.query(
        `DELETE FROM payment_accounts WHERE id = ? AND user_id = ?`,
        [id, userId]
    );
    return result;
};

const createTransfer = async ({
    userId,
    fromAccountId,
    toAccountId,
    amount,
    transferDate,
    note,
}) => {
    await db.ensureFeatureTables?.();
    const [result] = await db.query(
        `INSERT INTO account_transfers (
            user_id, from_account_id, to_account_id, amount, transfer_date, note
         ) VALUES (?, ?, ?, ?, ?, ?)`,
        [userId, fromAccountId, toAccountId, Number(amount), transferDate, note || null]
    );
    return result;
};

const getTransfers = async (userId, limit = 50) => {
    await db.ensureFeatureTables?.();
    const [rows] = await db.query(
        `SELECT
            t.*,
            fa.name AS from_account_name,
            fa.type AS from_account_type,
            ta.name AS to_account_name,
            ta.type AS to_account_type
         FROM account_transfers t
         JOIN payment_accounts fa ON fa.id = t.from_account_id
         JOIN payment_accounts ta ON ta.id = t.to_account_id
         WHERE t.user_id = ?
         ORDER BY t.transfer_date DESC, t.id DESC
         LIMIT ?`,
        [userId, Number(limit) || 50]
    );
    return rows;
};

const deleteTransfer = async (id, userId) => {
    await db.ensureFeatureTables?.();
    const [result] = await db.query(
        `DELETE FROM account_transfers WHERE id = ? AND user_id = ?`,
        [id, userId]
    );
    return result;
};

module.exports = {
    getAccountsWithBalances,
    getAccountById,
    createAccount,
    updateAccount,
    setDefaultAccount,
    deleteAccount,
    createTransfer,
    getTransfers,
    deleteTransfer,
};
