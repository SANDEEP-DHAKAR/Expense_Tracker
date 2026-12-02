const {
    getAccountsWithBalances,
    getAccountById,
    createAccount,
    updateAccount,
    setDefaultAccount,
    deleteAccount,
    createTransfer,
    getTransfers,
    deleteTransfer,
} = require("../models/accountModel");

const createHttpError = (message, status = 400) => {
    const err = new Error(message);
    err.status = status;
    return err;
};

const formatAccountRow = (row) => {
    const openingBalance = Number(row.opening_balance || 0);
    const totalSpent = Number(row.total_spent || 0);
    const monthlySpent = Number(row.monthly_spent || 0);
    const totalIncome = Number(row.total_income || 0);
    const monthlyIncome = Number(row.monthly_income || 0);
    const transfersIn = Number(row.transfers_in || 0);
    const transfersOut = Number(row.transfers_out || 0);
    const goalIn = Number(row.goal_in || 0);
    const goalOut = Number(row.goal_out || 0);
    const splitIn = Number(row.split_in || 0);
    const splitOut = Number(row.split_out || 0);
    const creditLimit = row.credit_limit !== null ? Number(row.credit_limit) : null;

    const netFlow =
        openingBalance +
        totalIncome +
        transfersIn +
        goalIn +
        splitIn -
        totalSpent -
        transfersOut -
        goalOut -
        splitOut;
    const isCreditCard = row.type === "credit_card";
    const outstandingDue = isCreditCard ? Math.max(-netFlow, 0) : 0;
    const availableCredit =
        isCreditCard && creditLimit && creditLimit > 0
            ? Math.max(creditLimit + netFlow, 0)
            : null;
    const utilizationPercentage =
        isCreditCard && creditLimit && creditLimit > 0
            ? Number(Math.min((outstandingDue / creditLimit) * 100, 100).toFixed(1))
            : 0;

    return {
        id: row.id,
        user_id: row.user_id,
        name: row.name,
        type: row.type,
        opening_balance: openingBalance,
        credit_limit: creditLimit,
        color: row.color || "emerald",
        is_default: Boolean(row.is_default),
        total_spent: totalSpent,
        monthly_spent: monthlySpent,
        total_income: totalIncome,
        monthly_income: monthlyIncome,
        transfers_in: transfersIn,
        transfers_out: transfersOut,
        current_balance: Number(netFlow.toFixed(2)),
        outstanding_due: Number(outstandingDue.toFixed(2)),
        available_credit: availableCredit !== null ? Number(availableCredit.toFixed(2)) : null,
        utilization_percentage: utilizationPercentage,
        created_at: row.created_at,
    };
};

const fetchAccountsOverview = async (userId) => {
    const [rawAccounts, transfers] = await Promise.all([
        getAccountsWithBalances(userId),
        getTransfers(userId, 50),
    ]);

    const accounts = rawAccounts.map(formatAccountRow);

    const totalLiquidBalance = Number(
        accounts
            .filter((acc) => acc.type !== "credit_card")
            .reduce((sum, acc) => sum + acc.current_balance, 0)
            .toFixed(2)
    );

    const totalCreditDue = Number(
        accounts
            .filter((acc) => acc.type === "credit_card")
            .reduce((sum, acc) => sum + acc.outstanding_due, 0)
            .toFixed(2)
    );

    const monthlyAccountSpend = Number(
        accounts.reduce((sum, acc) => sum + acc.monthly_spent, 0).toFixed(2)
    );

    return {
        accounts,
        transfers: transfers.map((t) => ({
            ...t,
            amount: Number(t.amount || 0),
        })),
        summary: {
            count: accounts.length,
            total_liquid_balance: totalLiquidBalance,
            total_credit_due: totalCreditDue,
            net_worth_across_accounts: Number((totalLiquidBalance - totalCreditDue).toFixed(2)),
            monthly_account_spend: monthlyAccountSpend,
            transfer_count: transfers.length,
        },
    };
};

const addAccount = async (userId, data) => {
    const { name, type, openingBalance, creditLimit, color, isDefault } = data;
    const cleanType = String(type || "bank").toLowerCase();

    const existing = await getAccountsWithBalances(userId);
    const shouldBeDefault = Boolean(isDefault) || existing.length === 0;

    const result = await createAccount({
        userId,
        name: String(name).trim(),
        type: cleanType,
        openingBalance: Number(openingBalance || 0),
        creditLimit: cleanType === "credit_card" && creditLimit ? Number(creditLimit) : null,
        color: color || "emerald",
        isDefault: shouldBeDefault,
    });

    const accounts = (await getAccountsWithBalances(userId)).map(formatAccountRow);
    return accounts.find((a) => a.id === result.insertId) || null;
};

const seedStarterAccounts = async (userId) => {
    const existing = await getAccountsWithBalances(userId);
    if (existing.length > 0) {
        return fetchAccountsOverview(userId);
    }

    await createAccount({
        userId,
        name: "Primary Bank / UPI",
        type: "upi",
        openingBalance: 0,
        color: "cyan",
        isDefault: true,
    });
    await createAccount({
        userId,
        name: "Cash Wallet",
        type: "cash",
        openingBalance: 0,
        color: "emerald",
        isDefault: false,
    });
    await createAccount({
        userId,
        name: "Credit Card",
        type: "credit_card",
        openingBalance: 0,
        creditLimit: 50000,
        color: "violet",
        isDefault: false,
    });

    return fetchAccountsOverview(userId);
};

const editAccount = async (id, userId, data) => {
    const existing = await getAccountById(id, userId);
    if (!existing) {
        throw createHttpError("Account not found", 404);
    }

    const cleanType = String(data.type || existing.type).toLowerCase();
    await updateAccount(id, userId, {
        name: String(data.name).trim(),
        type: cleanType,
        openingBalance:
            data.openingBalance !== undefined ? Number(data.openingBalance) : existing.opening_balance,
        creditLimit:
            cleanType === "credit_card" && data.creditLimit
                ? Number(data.creditLimit)
                : null,
        color: data.color || existing.color,
        isDefault: data.isDefault !== undefined ? Boolean(data.isDefault) : Boolean(existing.is_default),
    });

    const accounts = (await getAccountsWithBalances(userId)).map(formatAccountRow);
    return accounts.find((a) => a.id === Number(id)) || null;
};

const makeDefaultAccount = async (id, userId) => {
    const result = await setDefaultAccount(id, userId);
    if (result.affectedRows === 0) {
        throw createHttpError("Account not found", 404);
    }
    return { success: true, message: "Default account updated" };
};

const removeAccount = async (id, userId) => {
    const result = await deleteAccount(id, userId);
    if (result.affectedRows === 0) {
        throw createHttpError("Account not found", 404);
    }
    return { success: true, message: "Account deleted successfully" };
};

const addTransfer = async (userId, data) => {
    const { fromAccountId, toAccountId, amount, transferDate, note } = data;
    const [fromAcc, toAcc] = await Promise.all([
        getAccountById(Number(fromAccountId), userId),
        getAccountById(Number(toAccountId), userId),
    ]);

    if (!fromAcc || !toAcc) {
        throw createHttpError("One or both accounts not found", 404);
    }

    const result = await createTransfer({
        userId,
        fromAccountId: Number(fromAccountId),
        toAccountId: Number(toAccountId),
        amount: Number(amount),
        transferDate,
        note: note ? String(note).trim() : null,
    });

    return {
        success: true,
        id: result.insertId,
    };
};

const removeTransfer = async (id, userId) => {
    const result = await deleteTransfer(id, userId);
    if (result.affectedRows === 0) {
        throw createHttpError("Transfer not found", 404);
    }
    return { success: true, message: "Transfer deleted successfully" };
};

const assertAccountOwnership = async (accountId, userId) => {
    if (!accountId) return null;
    const acc = await getAccountById(Number(accountId), userId);
    if (!acc) {
        throw createHttpError("Selected payment account not found", 404);
    }
    return acc.id;
};

module.exports = {
    fetchAccountsOverview,
    addAccount,
    seedStarterAccounts,
    editAccount,
    makeDefaultAccount,
    removeAccount,
    addTransfer,
    removeTransfer,
    assertAccountOwnership,
};
