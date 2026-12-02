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
    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const pageSize = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 1000);
    const offset = (pageNum - 1) * pageSize;

    const allowedSortFields = ['expense_date', 'amount', 'created_at'];
    const sortField = allowedSortFields.includes(sortBy) ? sortBy : 'expense_date';
    const sortOrder = order.toLowerCase() === 'asc' ? 'ASC' : 'DESC';

    let query = `
        SELECT
            e.*,
            c.name AS category_name,
            a.name AS account_name,
            a.type AS account_type,
            er.id AS receipt_id,
            er.file_name AS receipt_name,
            er.mime_type AS receipt_mime
        FROM expenses e
        LEFT JOIN categories c ON e.category_id = c.id
        LEFT JOIN payment_accounts a ON e.account_id = a.id
        LEFT JOIN expense_receipts er ON er.expense_id = e.id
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
        page: pageNum,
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

const findExpensesInDateRange = async (userId, minDate, maxDate) => {
    await db.ensureFeatureTables?.();
    const [rows] = await db.query(
        `SELECT id, amount, note, DATE_FORMAT(expense_date, '%Y-%m-%d') AS expense_date
         FROM expenses
         WHERE user_id = ?
           AND expense_date BETWEEN ? AND ?`,
        [userId, minDate, maxDate]
    );
    return rows;
};

const bulkCreateExpenses = async (userId, rows) => {
    await db.ensureFeatureTables?.();
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();
        const chunkSize = 250;
        let insertedCount = 0;

        for (let i = 0; i < rows.length; i += chunkSize) {
            const chunk = rows.slice(i, i + chunkSize);
            const placeholders = chunk.map(() => "(?, ?, ?, ?, ?, ?)").join(", ");
            const values = [];
            chunk.forEach((row) => {
                values.push(
                    userId,
                    row.categoryId || null,
                    row.accountId || null,
                    Number(row.amount),
                    row.note || null,
                    row.expenseDate
                );
            });
            const [res] = await conn.query(
                `INSERT INTO expenses (user_id, category_id, account_id, amount, note, expense_date)
                 VALUES ${placeholders}`,
                values
            );
            insertedCount += res.affectedRows || chunk.length;
        }

        await conn.commit();
        return { insertedCount };
    } catch (err) {
        await conn.rollback();
        throw err;
    } finally {
        conn.release();
    }
};

// 🔍 VERIFY EXPENSE OWNERSHIP
const getExpenseByIdForUser = async (expenseId, userId) => {
    await db.ensureFeatureTables?.();
    const [rows] = await db.query(
        `SELECT id FROM expenses WHERE id = ? AND user_id = ? LIMIT 1`,
        [expenseId, userId]
    );
    return rows[0] || null;
};

// 📎 UPSERT EXPENSE RECEIPT
const upsertExpenseReceipt = async (
    userId,
    expenseId,
    { fileName, mimeType, fileSize = 0, dataUrl }
) => {
    await db.ensureFeatureTables?.();
    const [result] = await db.query(
        `INSERT INTO expense_receipts (user_id, expense_id, file_name, mime_type, file_size, data_url)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
            user_id = VALUES(user_id),
            file_name = VALUES(file_name),
            mime_type = VALUES(mime_type),
            file_size = VALUES(file_size),
            data_url = VALUES(data_url)`,
        [userId, expenseId, fileName, mimeType, Number(fileSize) || 0, dataUrl]
    );
    return result;
};

// 📄 GET EXPENSE RECEIPT
const getExpenseReceipt = async (expenseId, userId) => {
    await db.ensureFeatureTables?.();
    const [rows] = await db.query(
        `SELECT id, expense_id, file_name, mime_type, file_size, data_url, created_at
         FROM expense_receipts
         WHERE expense_id = ? AND user_id = ?
         LIMIT 1`,
        [expenseId, userId]
    );
    return rows[0] || null;
};

// 🗑️ DELETE EXPENSE RECEIPT
const deleteExpenseReceipt = async (expenseId, userId) => {
    await db.ensureFeatureTables?.();
    const [result] = await db.query(
        `DELETE FROM expense_receipts WHERE expense_id = ? AND user_id = ?`,
        [expenseId, userId]
    );
    return result;
};

module.exports = {
    createExpense,
    getExpenses,
    getExpensesForExport,
    getExpensesByCategory,
    updateExpense,
    deleteExpense,
    bulkDeleteExpenses,
    findExpensesInDateRange,
    bulkCreateExpenses,
    getExpenseByIdForUser,
    upsertExpenseReceipt,
    getExpenseReceipt,
    deleteExpenseReceipt
};