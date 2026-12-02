const db = require("../config/db");

const ALLOWED_SORT_FIELDS = ["income_date", "amount", "created_at"];

/**
 * Build reusable WHERE clauses and bound params for income queries.
 */
const buildIncomeFilters = (userId, { startDate, endDate, search, source, accountId } = {}) => {
    const clauses = ["i.user_id = ?"];
    const params = [userId];

    if (source) {
        clauses.push("i.source = ?");
        params.push(source);
    }

    if (accountId) {
        clauses.push("i.account_id = ?");
        params.push(accountId);
    }

    if (search) {
        clauses.push("(i.note LIKE ? OR i.source LIKE ?)");
        const searchValue = `%${search}%`;
        params.push(searchValue, searchValue);
    }

    if (startDate && endDate) {
        clauses.push("i.income_date BETWEEN ? AND ?");
        params.push(startDate, endDate);
    } else if (startDate) {
        clauses.push("i.income_date >= ?");
        params.push(startDate);
    } else if (endDate) {
        clauses.push("i.income_date <= ?");
        params.push(endDate);
    }

    return {
        whereSql: clauses.join(" AND "),
        params,
    };
};

const createIncome = async (userId, source, amount, note, incomeDate, accountId = null) => {
    await db.ensureFeatureTables?.();
    const query = `
        INSERT INTO incomes (user_id, account_id, source, amount, note, income_date)
        VALUES (?, ?, ?, ?, ?, ?)
    `;
    const [result] = await db.query(query, [
        userId,
        accountId || null,
        source,
        amount,
        note,
        incomeDate,
    ]);
    return result;
};

const getIncomes = async (
    userId,
    {
        startDate,
        endDate,
        search,
        source,
        accountId,
        page = 1,
        limit = 10,
        sortBy = "income_date",
        order = "desc",
    } = {}
) => {
    await db.ensureFeatureTables?.();
    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const pageSize = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 1000);
    const offset = (pageNum - 1) * pageSize;
    const sortField = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : "income_date";
    const sortOrder = String(order).toLowerCase() === "asc" ? "ASC" : "DESC";

    const { whereSql, params } = buildIncomeFilters(userId, {
        startDate,
        endDate,
        search,
        source,
        accountId,
    });

    const query = `
        SELECT i.*, a.name AS account_name, a.type AS account_type
        FROM incomes i
        LEFT JOIN payment_accounts a ON i.account_id = a.id
        WHERE ${whereSql}
        ORDER BY i.${sortField} ${sortOrder}, i.id DESC
        LIMIT ? OFFSET ?
    `;
    const countQuery = `
        SELECT COUNT(*) AS total
        FROM incomes i
        WHERE ${whereSql}
    `;

    const [rows] = await db.query(query, [...params, pageSize, offset]);
    const [countRows] = await db.query(countQuery, params);

    return {
        data: rows,
        total: countRows[0].total,
        page: pageNum,
        limit: pageSize,
    };
};

const getIncomesForExport = async (
    userId,
    {
        startDate,
        endDate,
        search,
        source,
        accountId,
        sortBy = "income_date",
        order = "desc",
    } = {}
) => {
    await db.ensureFeatureTables?.();
    const sortField = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : "income_date";
    const sortOrder = String(order).toLowerCase() === "asc" ? "ASC" : "DESC";

    const { whereSql, params } = buildIncomeFilters(userId, {
        startDate,
        endDate,
        search,
        source,
        accountId,
    });

    const query = `
        SELECT i.*, a.name AS account_name
        FROM incomes i
        LEFT JOIN payment_accounts a ON i.account_id = a.id
        WHERE ${whereSql}
        ORDER BY i.${sortField} ${sortOrder}, i.id DESC
        LIMIT 10000
    `;

    const [rows] = await db.query(query, params);
    return rows;
};

const getIncomeSummary = async (userId) => {
    await db.ensureFeatureTables?.();
    const query = `
        SELECT
            COALESCE(SUM(amount), 0) AS total_income,
            COALESCE(SUM(CASE
                WHEN MONTH(income_date) = MONTH(CURRENT_DATE())
                AND YEAR(income_date) = YEAR(CURRENT_DATE())
                THEN amount ELSE 0 END), 0) AS monthly_income,
            COUNT(*) AS total_count
        FROM incomes
        WHERE user_id = ?
    `;
    const [rows] = await db.query(query, [userId]);

    const sourceBreakdownQuery = `
        SELECT source, COALESCE(SUM(amount), 0) AS total
        FROM incomes
        WHERE user_id = ?
        GROUP BY source
        ORDER BY total DESC
    `;
    const [bySource] = await db.query(sourceBreakdownQuery, [userId]);

    return {
        ...rows[0],
        by_source: bySource,
    };
};

const updateIncome = async (id, userId, source, amount, note, incomeDate, accountId) => {
    await db.ensureFeatureTables?.();
    const updates = [];
    const params = [];

    if (source !== undefined) {
        updates.push("source = ?");
        params.push(source);
    }
    if (accountId !== undefined) {
        updates.push("account_id = ?");
        params.push(accountId);
    }
    if (amount !== undefined) {
        updates.push("amount = ?");
        params.push(amount);
    }
    if (note !== undefined) {
        updates.push("note = ?");
        params.push(note);
    }
    if (incomeDate !== undefined) {
        updates.push("income_date = ?");
        params.push(incomeDate);
    }

    if (updates.length === 0) {
        throw new Error("No fields to update");
    }

    const query = `UPDATE incomes SET ${updates.join(", ")} WHERE id = ? AND user_id = ?`;
    params.push(id, userId);

    const [result] = await db.query(query, params);
    return result;
};

const deleteIncome = async (id, userId) => {
    const query = `
        DELETE FROM incomes
        WHERE id = ? AND user_id = ?
    `;
    const [result] = await db.query(query, [id, userId]);
    return result;
};

module.exports = {
    createIncome,
    getIncomes,
    getIncomesForExport,
    getIncomeSummary,
    updateIncome,
    deleteIncome,
};
