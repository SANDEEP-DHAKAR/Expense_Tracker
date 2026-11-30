const db = require('../config/db');

// ➕ CREATE EXPENSE
const createExpense = async (userId, categoryId, amount, note, expenseDate, accountId = null) => {
    await db.ensureFeatureTables?.();
    const query = `
        INSERT INTO expenses (user_id, category_id, account_id, amount, note, expense_date)
        VALUES (?, ?, ?, ?, ?, ?)
    `;

    const [result] = await db.query(query, [
        userId,
        categoryId,
        accountId || null,
        amount,
        note,
        expenseDate
    ]);

    return result;
};

// 📥 GET EXPENSES (PAGINATION + SEARCH + FILTER + SORTING)
const getExpenses = async (
    userId,
    {
        startDate,
        endDate,
        minAmount,
        maxAmount,
        search,
        categoryId,
        accountId,
        page = 1,
        limit = 10,
        sortBy = 'expense_date',
        order = 'desc'
    }
) => {
    await db.ensureFeatureTables?.();
    const offset = (Number(page) > 1 ? Number(page) - 1 : 0) * Number(limit);
    const pageSize = Math.min(Math.max(Number(limit) || 10, 1), 1000);

    const allowedSortFields = ['expense_date', 'amount', 'created_at'];
    const sortField = allowedSortFields.includes(sortBy) ? sortBy : 'expense_date';
    const sortOrder = order.toLowerCase() === 'asc' ? 'ASC' : 'DESC';

    let query = `
        SELECT e.*, c.name AS category_name, a.name AS account_name, a.type AS account_type
        FROM expenses e
        LEFT JOIN categories c ON e.category_id = c.id
        LEFT JOIN payment_accounts a ON e.account_id = a.id
        WHERE e.user_id = ?
    `;

    let countQuery = `
        SELECT COUNT(*) as total
        FROM expenses e
        WHERE e.user_id = ?
    `;

    const params = [userId];
    const countParams = [userId];

    if (categoryId) {
        query += ` AND e.category_id = ?`;
        countQuery += ` AND e.category_id = ?`;
        params.push(categoryId);
        countParams.push(categoryId);
    }

    if (accountId) {
        query += ` AND e.account_id = ?`;
        countQuery += ` AND e.account_id = ?`;
        params.push(accountId);
        countParams.push(accountId);
    }

    if (search) {
        query += ` AND (e.note LIKE ? OR c.name LIKE ? OR a.name LIKE ?)`;
        countQuery += ` AND (e.note LIKE ? OR EXISTS (SELECT 1 FROM categories c2 WHERE c2.id = e.category_id AND c2.name LIKE ?))`;
        const searchValue = `%${search}%`;
        params.push(searchValue, searchValue, searchValue);
        countParams.push(searchValue, searchValue);
    }

    if (minAmount !== undefined && minAmount !== '' && !Number.isNaN(Number(minAmount))) {
        query += ` AND e.amount >= ?`;
        countQuery += ` AND e.amount >= ?`;
        params.push(Number(minAmount));
        countParams.push(Number(minAmount));
    }

    if (maxAmount !== undefined && maxAmount !== '' && !Number.isNaN(Number(maxAmount))) {
        query += ` AND e.amount <= ?`;
        countQuery += ` AND e.amount <= ?`;
        params.push(Number(maxAmount));
        countParams.push(Number(maxAmount));
    }

    if (startDate && endDate) {
        query += ` AND e.expense_date BETWEEN ? AND ?`;
        countQuery += ` AND e.expense_date BETWEEN ? AND ?`;
        params.push(startDate, endDate);
        countParams.push(startDate, endDate);
    } else if (startDate) {
        query += ` AND e.expense_date >= ?`;
        countQuery += ` AND e.expense_date >= ?`;
        params.push(startDate);
        countParams.push(startDate);
    } else if (endDate) {
        query += ` AND e.expense_date <= ?`;
        countQuery += ` AND e.expense_date <= ?`;
        params.push(endDate);
        countParams.push(endDate);
    }

    query += ` ORDER BY e.${sortField} ${sortOrder} LIMIT ? OFFSET ?`;
    params.push(pageSize, offset);

    const [rows] = await db.query(query, params);
    const [countRows] = await db.query(countQuery, countParams);

    return {
        data: rows,
        total: countRows[0].total,
        page: Number(page),
        limit: pageSize
    };
};

const getExpensesForExport = async (
    userId,
    {
        startDate,
        endDate,
        minAmount,
        maxAmount,
        search,
        categoryId,
        accountId,
        sortBy = 'expense_date',
        order = 'desc'
    }
) => {
    await db.ensureFeatureTables?.();
    const allowedSortFields = ['expense_date', 'amount', 'created_at'];
    const sortField = allowedSortFields.includes(sortBy) ? sortBy : 'expense_date';
    const sortOrder = order.toLowerCase() === 'asc' ? 'ASC' : 'DESC';

    let query = `
        SELECT e.*, c.name AS category_name, a.name AS account_name
        FROM expenses e
        LEFT JOIN categories c ON e.category_id = c.id
        LEFT JOIN payment_accounts a ON e.account_id = a.id
        WHERE e.user_id = ?
    `;

    const params = [userId];

    if (categoryId) {
        query += ` AND e.category_id = ?`;
        params.push(categoryId);
    }

    if (accountId) {
        query += ` AND e.account_id = ?`;
        params.push(accountId);
    }

    if (search) {
        query += ` AND (e.note LIKE ? OR c.name LIKE ? OR a.name LIKE ?)`;
        const searchValue = `%${search}%`;
        params.push(searchValue, searchValue, searchValue);
    }

    if (minAmount !== undefined && minAmount !== '' && !Number.isNaN(Number(minAmount))) {
        query += ` AND e.amount >= ?`;
        params.push(Number(minAmount));
    }

    if (maxAmount !== undefined && maxAmount !== '' && !Number.isNaN(Number(maxAmount))) {
        query += ` AND e.amount <= ?`;
        params.push(Number(maxAmount));
    }

    if (startDate && endDate) {
        query += ` AND e.expense_date BETWEEN ? AND ?`;
        params.push(startDate, endDate);
    } else if (startDate) {
        query += ` AND e.expense_date >= ?`;
        params.push(startDate);
    } else if (endDate) {
        query += ` AND e.expense_date <= ?`;
        params.push(endDate);
    }

    query += ` ORDER BY e.${sortField} ${sortOrder} LIMIT 10000`;

    const [rows] = await db.query(query, params);
    return rows;
};

const getExpensesByCategory = async (userId, categoryId) => {
    const query = `
        SELECT e.*, c.name AS category_name
        FROM expenses e
        LEFT JOIN categories c ON e.category_id = c.id
        WHERE e.user_id = ? AND e.category_id = ?
        ORDER BY e.expense_date DESC
        LIMIT 100
    `;

    const [rows] = await db.query(query, [userId, categoryId]);
    return rows;
};

// ✏️ UPDATE EXPENSE
const updateExpense = async (id, userId, categoryId, amount, note, expenseDate, accountId) => {
    await db.ensureFeatureTables?.();
    let query = `UPDATE expenses SET `;
    const params = [];
    const updates = [];

    if (categoryId !== undefined) {
        updates.push(`category_id = ?`);
        params.push(categoryId);
    }

    if (accountId !== undefined) {
        updates.push(`account_id = ?`);
        params.push(accountId);
    }

    if (amount !== undefined) {
        updates.push(`amount = ?`);
        params.push(amount);
    }

    if (note !== undefined) {
        updates.push(`note = ?`);
        params.push(note);
    }

    if (expenseDate !== undefined) {
        updates.push(`expense_date = ?`);
        params.push(expenseDate);
    }

    if (updates.length === 0) {
        throw new Error("No fields to update");
    }

    query += updates.join(', ') + ` WHERE id = ? AND user_id = ?`;
    params.push(id, userId);

    const [result] = await db.query(query, params);

    return result;
};

// ❌ DELETE EXPENSE
const deleteExpense = async (id, userId) => {
    const query = `
        DELETE FROM expenses
        WHERE id = ? AND user_id = ?
    `;

    const [result] = await db.query(query, [id, userId]);

    return result;
};

// 🗑️ BULK DELETE EXPENSES
const bulkDeleteExpenses = async (ids, userId) => {
    const placeholders = ids.map(() => '?').join(', ');
    const query = `
        DELETE FROM expenses
        WHERE user_id = ? AND id IN (${placeholders})
    `;

    const [result] = await db.query(query, [userId, ...ids]);
    return result;
};

module.exports = {
    createExpense,
    getExpenses,
    getExpensesForExport,
    getExpensesByCategory,
    updateExpense,
    deleteExpense,
    bulkDeleteExpenses
};