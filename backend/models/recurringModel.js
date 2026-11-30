const db = require("../config/db");

const createRecurring = async ({
    userId,
    categoryId,
    accountId,
    title,
    amount,
    frequency,
    intervalCount,
    startDate,
    nextDueDate,
    lastLoggedAt,
    endDate,
    autoLog,
    isActive,
    note,
}) => {
    await db.ensureFeatureTables?.();

    const query = `
        INSERT INTO recurring_expenses (
            user_id, category_id, account_id, title, amount, frequency, interval_count,
            start_date, next_due_date, last_logged_at, end_date,
            auto_log, is_active, note
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const [result] = await db.query(query, [
        userId,
        categoryId || null,
        accountId || null,
        title,
        amount,
        frequency,
        intervalCount,
        startDate,
        nextDueDate,
        lastLoggedAt || null,
        endDate || null,
        autoLog ? 1 : 0,
        isActive ? 1 : 0,
        note || null,
    ]);

    return result;
};

const getRecurringList = async (userId) => {
    await db.ensureFeatureTables?.();

    const query = `
        SELECT r.*, c.name AS category_name, a.name AS account_name, a.type AS account_type
        FROM recurring_expenses r
        LEFT JOIN categories c ON r.category_id = c.id
        LEFT JOIN payment_accounts a ON r.account_id = a.id
        WHERE r.user_id = ?
        ORDER BY r.is_active DESC, r.next_due_date ASC, r.id DESC
    `;

    const [rows] = await db.query(query, [userId]);
    return rows;
};

const getRecurringById = async (id, userId) => {
    await db.ensureFeatureTables?.();

    const query = `
        SELECT r.*, c.name AS category_name, a.name AS account_name, a.type AS account_type
        FROM recurring_expenses r
        LEFT JOIN categories c ON r.category_id = c.id
        LEFT JOIN payment_accounts a ON r.account_id = a.id
        WHERE r.id = ? AND r.user_id = ?
    `;

    const [rows] = await db.query(query, [id, userId]);
    return rows[0] || null;
};

const getDueAutoRecurring = async (userId = null, todayStr) => {
    await db.ensureFeatureTables?.();

    let query = `
        SELECT r.*, c.name AS category_name, a.name AS account_name
        FROM recurring_expenses r
        LEFT JOIN categories c ON r.category_id = c.id
        LEFT JOIN payment_accounts a ON r.account_id = a.id
        WHERE r.is_active = 1
          AND r.auto_log = 1
          AND r.next_due_date <= ?
    `;
    const params = [todayStr];

    if (userId) {
        query += ` AND r.user_id = ?`;
        params.push(userId);
    }

    query += ` ORDER BY r.next_due_date ASC, r.id ASC`;

    const [rows] = await db.query(query, params);
    return rows;
};

const claimRecurringCycle = async ({
    id,
    userId,
    expectedNextDueDate,
    newNextDueDate,
    lastLoggedAt,
    isActive,
}) => {
    const query = `
        UPDATE recurring_expenses
        SET next_due_date = ?,
            last_logged_at = ?,
            is_active = ?
        WHERE id = ?
          AND user_id = ?
          AND next_due_date = ?
          AND is_active = 1
    `;

    const [result] = await db.query(query, [
        newNextDueDate,
        lastLoggedAt,
        isActive ? 1 : 0,
        id,
        userId,
        expectedNextDueDate,
    ]);

    return result.affectedRows > 0;
};

const updateRecurring = async (
    id,
    userId,
    {
        categoryId,
        accountId,
        title,
        amount,
        frequency,
        intervalCount,
        startDate,
        nextDueDate,
        endDate,
        autoLog,
        isActive,
        note,
    }
) => {
    await db.ensureFeatureTables?.();

    const query = `
        UPDATE recurring_expenses
        SET category_id = ?,
            account_id = ?,
            title = ?,
            amount = ?,
            frequency = ?,
            interval_count = ?,
            start_date = ?,
            next_due_date = ?,
            end_date = ?,
            auto_log = ?,
            is_active = ?,
            note = ?
        WHERE id = ? AND user_id = ?
    `;

    const [result] = await db.query(query, [
        categoryId || null,
        accountId || null,
        title,
        amount,
        frequency,
        intervalCount,
        startDate,
        nextDueDate,
        endDate || null,
        autoLog ? 1 : 0,
        isActive ? 1 : 0,
        note || null,
        id,
        userId,
    ]);

    return result;
};

const toggleRecurringStatus = async (id, userId, isActive) => {
    await db.ensureFeatureTables?.();

    const query = `
        UPDATE recurring_expenses
        SET is_active = ?
        WHERE id = ? AND user_id = ?
    `;

    const [result] = await db.query(query, [isActive ? 1 : 0, id, userId]);
    return result;
};

const deleteRecurring = async (id, userId) => {
    await db.ensureFeatureTables?.();

    const query = `
        DELETE FROM recurring_expenses
        WHERE id = ? AND user_id = ?
    `;

    const [result] = await db.query(query, [id, userId]);
    return result;
};

module.exports = {
    createRecurring,
    getRecurringList,
    getRecurringById,
    getDueAutoRecurring,
    claimRecurringCycle,
    updateRecurring,
    toggleRecurringStatus,
    deleteRecurring,
};
