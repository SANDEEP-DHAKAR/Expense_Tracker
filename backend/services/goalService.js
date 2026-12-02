const db = require("../config/db");
const {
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
} = require("../models/goalModel");
const { assertAccountOwnership } = require("./accountService");
const { createNotification } = require("./notificationService");

const createHttpError = (message, status = 400) => {
    const err = new Error(message);
    err.status = status;
    return err;
};

const toIsoDate = (date) => {
    if (!date) return null;
    if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}/.test(date)) {
        return date.slice(0, 10);
    }
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return null;
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
};

const getTodayIso = () => toIsoDate(new Date());

const diffDays = (fromIso, toIso) => {
    const a = Date.parse(`${fromIso}T00:00:00Z`);
    const b = Date.parse(`${toIso}T00:00:00Z`);
    return Math.round((b - a) / 86400000);
};

const formatGoalRecord = (goal, transactions = [], todayStr = getTodayIso()) => {
    const targetAmount = Number(goal.target_amount || 0);
    const savedAmount = Number(goal.saved_amount || 0);
    const remainingAmount = Math.max(targetAmount - savedAmount, 0);
    const rawPercentage = targetAmount > 0 ? (savedAmount / targetAmount) * 100 : 0;
    const progressPercentage = Number(Math.min(rawPercentage, 100).toFixed(1));
    const targetDate = toIsoDate(goal.target_date);

    let daysRemaining = null;
    let requiredPerMonth = null;
    let requiredPerDay = null;
    let isOverdue = false;

    if (targetDate) {
        daysRemaining = diffDays(todayStr, targetDate);
        isOverdue = daysRemaining < 0 && remainingAmount > 0 && goal.status !== "completed";

        if (remainingAmount > 0 && daysRemaining > 0) {
            const monthsLeft = Math.max(daysRemaining / 30.4375, 1);
            requiredPerMonth = Number((remainingAmount / monthsLeft).toFixed(2));
            requiredPerDay = Number((remainingAmount / daysRemaining).toFixed(2));
        } else if (remainingAmount > 0 && daysRemaining <= 0) {
            requiredPerMonth = Number(remainingAmount.toFixed(2));
            requiredPerDay = Number(remainingAmount.toFixed(2));
        } else {
            requiredPerMonth = 0;
            requiredPerDay = 0;
        }
    }

    return {
        id: goal.id,
        user_id: goal.user_id,
        title: goal.title,
        category: goal.category || "General",
        target_amount: targetAmount,
        saved_amount: savedAmount,
        remaining_amount: Number(remainingAmount.toFixed(2)),
        progress_percentage: progressPercentage,
        target_date: targetDate,
        days_remaining: daysRemaining,
        required_per_month: requiredPerMonth,
        required_per_day: requiredPerDay,
        is_overdue: isOverdue,
        priority: goal.priority || "medium",
        color: goal.color || "emerald",
        status: goal.status || "active",
        note: goal.note || "",
        created_at: goal.created_at,
        transactions: transactions.map((tx) => ({
            ...tx,
            amount: Number(tx.amount || 0),
            transaction_date: toIsoDate(tx.transaction_date),
        })),
    };
};

const fetchGoalsOverview = async (userId) => {
    const [goals, allTx] = await Promise.all([
        getGoalsByUser(userId),
        getAllGoalTransactionsForUser(userId),
    ]);

    const txByGoal = new Map();
    allTx.forEach((tx) => {
        if (!txByGoal.has(tx.goal_id)) {
            txByGoal.set(tx.goal_id, []);
        }
        txByGoal.get(tx.goal_id).push(tx);
    });

    const todayStr = getTodayIso();
    const formattedGoals = goals.map((goal) =>
        formatGoalRecord(goal, txByGoal.get(goal.id) || [], todayStr)
    );

    const activeGoals = formattedGoals.filter((g) => g.status === "active");
    const completedGoals = formattedGoals.filter((g) => g.status === "completed");
    const totalTarget = Number(
        formattedGoals.reduce((sum, g) => sum + g.target_amount, 0).toFixed(2)
    );
    const totalSaved = Number(
        formattedGoals.reduce((sum, g) => sum + g.saved_amount, 0).toFixed(2)
    );
    const totalMonthlyRequired = Number(
        activeGoals
            .reduce((sum, g) => sum + Number(g.required_per_month || 0), 0)
            .toFixed(2)
    );
    const overallProgress =
        totalTarget > 0 ? Number(Math.min((totalSaved / totalTarget) * 100, 100).toFixed(1)) : 0;

    return {
        goals: formattedGoals,
        summary: {
            total_goals: formattedGoals.length,
            active_count: activeGoals.length,
            completed_count: completedGoals.length,
            paused_count: formattedGoals.filter((g) => g.status === "paused").length,
            total_target: totalTarget,
            total_saved: totalSaved,
            total_remaining: Number(Math.max(totalTarget - totalSaved, 0).toFixed(2)),
            overall_progress: overallProgress,
            total_monthly_required: totalMonthlyRequired,
        },
    };
};

const addGoal = async (userId, data) => {
    const {
        title,
        category = "General",
        targetAmount,
        initialSavedAmount = 0,
        accountId,
        targetDate,
        priority = "medium",
        color = "emerald",
        note,
    } = data;

    const cleanTarget = Number(targetAmount);
    const cleanInitial = Number(initialSavedAmount || 0);
    const verifiedAccountId = await assertAccountOwnership(accountId, userId);
    const initialStatus = cleanInitial >= cleanTarget ? "completed" : "active";

    const result = await createGoal({
        userId,
        title: String(title).trim(),
        category: String(category || "General").trim(),
        targetAmount: cleanTarget,
        savedAmount: cleanInitial,
        targetDate: targetDate ? toIsoDate(targetDate) : null,
        priority: String(priority || "medium").toLowerCase(),
        color: color || "emerald",
        status: initialStatus,
        note: note ? String(note).trim() : null,
    });

    const goalId = result.insertId;

    if (cleanInitial > 0) {
        await insertGoalTransaction({
            userId,
            goalId,
            accountId: verifiedAccountId,
            type: "deposit",
            amount: cleanInitial,
            transactionDate: getTodayIso(),
            note: "Initial goal contribution",
        });
    }

    if (initialStatus === "completed") {
        createNotification(
            userId,
            "success",
            `Goal achieved: ${String(title).trim()} 🎉`
        ).catch(() => null);
    }

    const created = await getGoalById(goalId, userId);
    const txs = await getGoalTransactionsByGoal(goalId, userId);
    return formatGoalRecord(created, txs);
};

const editGoal = async (id, userId, data) => {
    const existing = await getGoalById(id, userId);
    if (!existing) {
        throw createHttpError("Savings goal not found", 404);
    }

    const cleanTarget = Number(data.targetAmount);
    const currentSaved = Number(existing.saved_amount || 0);
    let nextStatus = data.status ? String(data.status).toLowerCase() : existing.status;

    if (nextStatus !== "paused") {
        nextStatus = currentSaved >= cleanTarget ? "completed" : "active";
    }

    await updateGoal(id, userId, {
        title: String(data.title).trim(),
        category: String(data.category || existing.category || "General").trim(),
        targetAmount: cleanTarget,
        targetDate: data.targetDate ? toIsoDate(data.targetDate) : null,
        priority: String(data.priority || existing.priority || "medium").toLowerCase(),
        color: data.color || existing.color || "emerald",
        status: nextStatus,
        note: data.note !== undefined ? (data.note ? String(data.note).trim() : null) : existing.note,
    });

    const updated = await getGoalById(id, userId);
    const txs = await getGoalTransactionsByGoal(id, userId);
    return formatGoalRecord(updated, txs);
};

const recordGoalTransaction = async (goalId, userId, data) => {
    const txType = String(data.type).toLowerCase();
    const txAmount = Number(data.amount);
    const verifiedAccountId = await assertAccountOwnership(data.accountId, userId);

    const conn = await db.getConnection();
    let goal;
    let nextStatus;

    try {
        await conn.beginTransaction();

        goal = await getGoalById(goalId, userId, { forUpdate: true, conn });
        if (!goal) {
            throw createHttpError("Savings goal not found", 404);
        }

        const currentSaved = Number(goal.saved_amount || 0);
        if (txType === "withdraw" && txAmount > currentSaved) {
            throw createHttpError(
                `Cannot withdraw more than current saved amount (₹${currentSaved.toLocaleString("en-IN")})`,
                400
            );
        }

        await insertGoalTransaction(
            {
                userId,
                goalId: goal.id,
                accountId: verifiedAccountId,
                type: txType,
                amount: txAmount,
                transactionDate: toIsoDate(data.transactionDate) || getTodayIso(),
                note: data.note ? String(data.note).trim() : null,
            },
            conn
        );

        const newSaved = Math.max(await computeGoalLedgerSum(goal.id, userId, conn), 0);
        const targetAmount = Number(goal.target_amount || 0);
        nextStatus = goal.status;
        if (goal.status !== "paused") {
            nextStatus = newSaved >= targetAmount ? "completed" : "active";
        } else if (newSaved >= targetAmount) {
            nextStatus = "completed";
        }

        await updateGoalSavedAndStatus(goal.id, userId, newSaved, nextStatus, conn);
        await conn.commit();
    } catch (err) {
        await conn.rollback().catch(() => null);
        throw err;
    } finally {
        conn.release();
    }

    if (goal.status !== "completed" && nextStatus === "completed") {
        createNotification(
            userId,
            "success",
            `Goal achieved: ${goal.title} 🎉`
        ).catch(() => null);
    }

    const updated = await getGoalById(goal.id, userId);
    const txs = await getGoalTransactionsByGoal(goal.id, userId);
    return formatGoalRecord(updated, txs);
};

const removeGoalTransaction = async (goalId, txId, userId) => {
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();

        const goal = await getGoalById(goalId, userId, { forUpdate: true, conn });
        if (!goal) {
            throw createHttpError("Savings goal not found", 404);
        }

        const tx = await getGoalTransactionById(txId, goalId, userId, conn);
        if (!tx) {
            throw createHttpError("Goal transaction not found", 404);
        }

        const delta = tx.type === "deposit" ? -Number(tx.amount) : Number(tx.amount);
        const projectedBalance = Number(goal.saved_amount || 0) + delta;
        if (projectedBalance < 0) {
            throw createHttpError(
                "Cannot delete this deposit because withdrawals have already used these funds",
                400
            );
        }

        await deleteGoalTransaction(txId, goalId, userId, conn);
        const newSaved = Math.max(await computeGoalLedgerSum(goalId, userId, conn), 0);
        const targetAmount = Number(goal.target_amount || 0);
        const nextStatus =
            goal.status === "paused"
                ? "paused"
                : newSaved >= targetAmount
                  ? "completed"
                  : "active";

        await updateGoalSavedAndStatus(goalId, userId, newSaved, nextStatus, conn);
        await conn.commit();
    } catch (err) {
        await conn.rollback().catch(() => null);
        throw err;
    } finally {
        conn.release();
    }

    const updated = await getGoalById(goalId, userId);
    const txs = await getGoalTransactionsByGoal(goalId, userId);
    return formatGoalRecord(updated, txs);
};

const removeGoal = async (id, userId) => {
    const result = await deleteGoal(id, userId);
    if (result.affectedRows === 0) {
        throw createHttpError("Savings goal not found", 404);
    }
    return {
        success: true,
        message: "Savings goal deleted successfully",
    };
};

module.exports = {
    fetchGoalsOverview,
    addGoal,
    editGoal,
    recordGoalTransaction,
    removeGoalTransaction,
    removeGoal,
};
