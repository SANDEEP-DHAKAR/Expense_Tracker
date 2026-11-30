const {
    createIncome,
    getIncomes,
    getIncomesForExport,
    getIncomeSummary,
    updateIncome,
    deleteIncome,
} = require("../models/incomeModel");
const { assertAccountOwnership } = require("./accountService");

const createHttpError = (message, status = 400) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

const addIncome = async (userId, data) => {
    const { source, accountId, amount, note, incomeDate } = data;

    if (!source || !String(source).trim()) {
        throw createHttpError("Income source required", 400);
    }
    if (!amount || Number(amount) <= 0) {
        throw createHttpError("Valid amount required", 400);
    }
    if (!incomeDate) {
        throw createHttpError("Income date required", 400);
    }

    const verifiedAccountId = await assertAccountOwnership(accountId, userId);

    const result = await createIncome(
        userId,
        String(source).trim(),
        Number(amount),
        note ? String(note).trim() : null,
        incomeDate,
        verifiedAccountId
    );

    return {
        success: true,
        id: result.insertId,
    };
};

const fetchIncomes = async (userId, query) => {
    const result = await getIncomes(userId, query);
    return {
        success: true,
        ...result,
    };
};

const fetchIncomeSummary = async (userId) => {
    const summary = await getIncomeSummary(userId);
    return {
        total_income: Number(summary?.total_income ?? 0),
        monthly_income: Number(summary?.monthly_income ?? 0),
        total_count: Number(summary?.total_count ?? 0),
        by_source: (summary?.by_source || []).map((item) => ({
            source: item.source,
            total: Number(item.total ?? 0),
        })),
    };
};

const exportIncomes = async (userId, query) => {
    return getIncomesForExport(userId, query);
};

const editIncome = async (id, userId, data) => {
    const { source, accountId, amount, note, incomeDate } = data;

    if (!id) {
        throw createHttpError("Income ID required", 400);
    }
    if (!source || !String(source).trim()) {
        throw createHttpError("Income source required", 400);
    }
    if (!amount || Number(amount) <= 0) {
        throw createHttpError("Valid amount required", 400);
    }
    if (!incomeDate) {
        throw createHttpError("Income date required", 400);
    }

    const verifiedAccountId =
        accountId === undefined
            ? undefined
            : accountId
              ? await assertAccountOwnership(accountId, userId)
              : null;

    const result = await updateIncome(
        id,
        userId,
        String(source).trim(),
        Number(amount),
        note ? String(note).trim() : null,
        incomeDate,
        verifiedAccountId
    );

    if (result.affectedRows === 0) {
        throw createHttpError("Income record not found", 404);
    }

    return result;
};

const removeIncome = async (id, userId) => {
    if (!id) {
        throw createHttpError("Income ID required", 400);
    }

    const result = await deleteIncome(id, userId);

    if (result.affectedRows === 0) {
        throw createHttpError("Income record not found", 404);
    }

    return {
        success: true,
        message: "Income deleted successfully",
    };
};

module.exports = {
    addIncome,
    fetchIncomes,
    fetchIncomeSummary,
    exportIncomes,
    editIncome,
    removeIncome,
};
