const {
    createRecurring,
    getRecurringList,
    getRecurringById,
    getDueAutoRecurring,
    claimRecurringCycle,
    updateRecurring,
    toggleRecurringStatus,
    deleteRecurring,
} = require("../models/recurringModel");
const { addExpense, assertCategoryAccess } = require("./expenseService");
const { createNotification } = require("./notificationService");
const { assertAccountOwnership } = require("./accountService");

const MAX_CATCHUP_CYCLES_PER_SYNC = 24;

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

const parseIsoParts = (isoStr) => {
    const [y, m, d] = isoStr.split("-").map(Number);
    return { year: y, month: m, day: d };
};

const daysInMonth = (year, month) => new Date(year, month, 0).getDate();

/**
 * Calendar-safe date advancement (avoids Jan 31 -> Mar 3 rollover).
 */
const advanceDate = (isoDate, frequency, intervalCount = 1) => {
    const interval = Math.max(Number(intervalCount) || 1, 1);
    const { year, month, day } = parseIsoParts(isoDate);

    if (frequency === "daily") {
        const dt = new Date(Date.UTC(year, month - 1, day + interval));
        return dt.toISOString().slice(0, 10);
    }

    if (frequency === "weekly") {
        const dt = new Date(Date.UTC(year, month - 1, day + interval * 7));
        return dt.toISOString().slice(0, 10);
    }

    if (frequency === "monthly") {
        const zeroMonth = month - 1 + interval;
        const targetYear = year + Math.floor(zeroMonth / 12);
        const targetMonth = (zeroMonth % 12) + 1;
        const clampedDay = Math.min(day, daysInMonth(targetYear, targetMonth));
        return `${targetYear}-${String(targetMonth).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
    }

    if (frequency === "yearly") {
        const targetYear = year + interval;
        const clampedDay = Math.min(day, daysInMonth(targetYear, month));
        return `${targetYear}-${String(month).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
    }

    return isoDate;
};

const computeMonthlyEquivalent = (amount, frequency, intervalCount = 1) => {
    const amt = Number(amount || 0);
    const interval = Math.max(Number(intervalCount) || 1, 1);

    switch (frequency) {
        case "daily":
            return (amt * 30.4375) / interval;
        case "weekly":
            return (amt * 4.34524) / interval;
        case "yearly":
            return amt / (12 * interval);
        case "monthly":
        default:
            return amt / interval;
    }
};

const diffDays = (fromIso, toIso) => {
    const a = Date.parse(`${fromIso}T00:00:00Z`);
    const b = Date.parse(`${toIso}T00:00:00Z`);
    return Math.round((b - a) / 86400000);
};

const formatRecurringRecord = (row, todayStr) => {
    const nextDue = toIsoDate(row.next_due_date);
    const startDate = toIsoDate(row.start_date);
    const endDate = toIsoDate(row.end_date);
    const lastLoggedAt = toIsoDate(row.last_logged_at);
    const isActive = Boolean(row.is_active);
    const autoLog = Boolean(row.auto_log);
    const daysUntilDue = nextDue ? diffDays(todayStr, nextDue) : null;
    const isDue = isActive && nextDue !== null && nextDue <= todayStr;
    const isOverdue = isActive && nextDue !== null && nextDue < todayStr;
    const monthlyEquivalent = Number(
        computeMonthlyEquivalent(row.amount, row.frequency, row.interval_count).toFixed(2)
    );

    return {
        id: row.id,
        user_id: row.user_id,
        category_id: row.category_id,
        category_name: row.category_name || "Uncategorized",
        account_id: row.account_id || null,
        account_name: row.account_name || null,
        account_type: row.account_type || null,
        title: row.title,
        amount: Number(row.amount || 0),
        frequency: row.frequency,
        interval_count: Number(row.interval_count || 1),
        start_date: startDate,
        next_due_date: nextDue,
        last_logged_at: lastLoggedAt,
        end_date: endDate,
        auto_log: autoLog,
        is_active: isActive,
        note: row.note || "",
        days_until_due: daysUntilDue,
        is_due: isDue,
        is_overdue: isOverdue,
        monthly_equivalent: monthlyEquivalent,
        yearly_equivalent: Number((monthlyEquivalent * 12).toFixed(2)),
    };
};

/**
 * Processes all active auto_log recurring rules whose next_due_date <= today.
 * Uses atomic claim UPDATE per cycle to prevent duplicate logging under concurrent calls.
 */
const processDueRecurringExpenses = async (userId = null) => {
    const todayStr = getTodayIso();
    const dueItems = await getDueAutoRecurring(userId, todayStr);
    let loggedCount = 0;

    for (const item of dueItems) {
        let currentDue = toIsoDate(item.next_due_date);
        const endDate = toIsoDate(item.end_date);
        let cycles = 0;

        while (currentDue && currentDue <= todayStr && cycles < MAX_CATCHUP_CYCLES_PER_SYNC) {
            if (endDate && currentDue > endDate) {
                await toggleRecurringStatus(item.id, item.user_id, false);
                break;
            }

            const nextDue = advanceDate(currentDue, item.frequency, item.interval_count);
            const stillActive = !endDate || nextDue <= endDate;

            const claimed = await claimRecurringCycle({
                id: item.id,
                userId: item.user_id,
                expectedNextDueDate: currentDue,
                newNextDueDate: nextDue,
                lastLoggedAt: currentDue,
                isActive: stillActive,
            });

            if (!claimed) {
                break;
            }

            const expenseNote = (
                item.note
                    ? `${item.title} (${item.note})`
                    : `${item.title} (Auto-Recurring)`
            ).slice(0, 255);

            await addExpense(item.user_id, {
                categoryId: item.category_id,
                accountId: item.account_id || null,
                amount: Number(item.amount),
                note: expenseNote,
                expenseDate: currentDue,
            });

            await createNotification(
                item.user_id,
                "info",
                `Recurring expense auto-logged: ${item.title} (₹${Number(item.amount).toLocaleString("en-IN")})`
            ).catch(() => null);

            loggedCount += 1;
            cycles += 1;
            currentDue = nextDue;

            if (!stillActive) {
                break;
            }
        }
    }

    return { loggedCount };
};

const fetchRecurringOverviewOnly = async (userId) => {
    const rows = await getRecurringList(userId);
    const todayStr = getTodayIso();
    const items = rows.map((row) => formatRecurringRecord(row, todayStr));

    const activeItems = items.filter((item) => item.is_active);
    const pausedItems = items.filter((item) => !item.is_active);
    const dueItems = activeItems.filter((item) => item.is_due);

    const monthlyCommitment = Number(
        activeItems
            .reduce((acc, item) => acc + item.monthly_equivalent, 0)
            .toFixed(2)
    );

    return {
        items,
        summary: {
            total_count: items.length,
            active_count: activeItems.length,
            paused_count: pausedItems.length,
            due_count: dueItems.length,
            auto_log_count: activeItems.filter((item) => item.auto_log).length,
            monthly_commitment: monthlyCommitment,
            yearly_projection: Number((monthlyCommitment * 12).toFixed(2)),
        },
    };
};

const fetchRecurringDashboard = async (userId) => {
    await processDueRecurringExpenses(userId);
    return fetchRecurringOverviewOnly(userId);
};

const addRecurringRule = async (userId, data) => {
    const {
        categoryId,
        accountId,
        title,
        amount,
        frequency = "monthly",
        intervalCount = 1,
        startDate,
        nextDueDate,
        endDate,
        autoLog = true,
        isActive = true,
        logFirstNow = false,
        note,
    } = data;

    const cleanTitle = String(title || "").trim();
    const cleanFreq = String(frequency).toLowerCase();
    const cleanInterval = Math.max(Number(intervalCount) || 1, 1);
    const cleanStart = toIsoDate(startDate);
    const cleanEnd = endDate ? toIsoDate(endDate) : null;
    const todayStr = getTodayIso();

    if (!cleanTitle) throw createHttpError("Title is required", 400);
    if (!amount || Number(amount) <= 0) throw createHttpError("Valid amount required", 400);
    if (!cleanStart) throw createHttpError("Valid startDate required", 400);

    const verifiedAccountId = await assertAccountOwnership(accountId, userId);
    const verifiedCategoryId = await assertCategoryAccess(categoryId, userId);

    let initialNextDue = nextDueDate ? toIsoDate(nextDueDate) : cleanStart;
    let initialLastLogged = null;
    let activeFlag = Boolean(isActive);

    if (logFirstNow && cleanStart <= todayStr) {
        const expenseNote = (
            note
                ? `${cleanTitle} (${String(note).trim()})`
                : `${cleanTitle} (Recurring)`
        ).slice(0, 255);

        await addExpense(userId, {
            categoryId: verifiedCategoryId,
            accountId: verifiedAccountId,
            amount: Number(amount),
            note: expenseNote,
            expenseDate: cleanStart,
        });

        initialLastLogged = cleanStart;
        initialNextDue = advanceDate(cleanStart, cleanFreq, cleanInterval);
        if (cleanEnd && initialNextDue > cleanEnd) {
            activeFlag = false;
        }
    }

    const result = await createRecurring({
        userId,
        categoryId: verifiedCategoryId,
        accountId: verifiedAccountId,
        title: cleanTitle,
        amount: Number(amount),
        frequency: cleanFreq,
        intervalCount: cleanInterval,
        startDate: cleanStart,
        nextDueDate: initialNextDue,
        lastLoggedAt: initialLastLogged,
        endDate: cleanEnd,
        autoLog: Boolean(autoLog),
        isActive: activeFlag,
        note: note ? String(note).trim() : null,
    });

    const created = await getRecurringById(result.insertId, userId);
    return formatRecurringRecord(created, todayStr);
};

const editRecurringRule = async (id, userId, data) => {
    const existing = await getRecurringById(id, userId);
    if (!existing) {
        throw createHttpError("Recurring rule not found", 404);
    }

    const cleanTitle = String(data.title || "").trim();
    const cleanFreq = String(data.frequency || existing.frequency).toLowerCase();
    const cleanInterval = Math.max(Number(data.intervalCount || existing.interval_count) || 1, 1);
    const cleanStart = toIsoDate(data.startDate || existing.start_date);
    const cleanNextDue = toIsoDate(data.nextDueDate || existing.next_due_date);
    const cleanEnd = data.endDate ? toIsoDate(data.endDate) : null;
    const verifiedAccountId =
        data.accountId === undefined
            ? existing.account_id
            : data.accountId
              ? await assertAccountOwnership(data.accountId, userId)
              : null;

    const verifiedCategoryId =
        data.categoryId === undefined
            ? existing.category_id
            : data.categoryId
              ? await assertCategoryAccess(data.categoryId, userId)
              : null;

    await updateRecurring(id, userId, {
        categoryId: verifiedCategoryId,
        accountId: verifiedAccountId,
        title: cleanTitle,
        amount: Number(data.amount),
        frequency: cleanFreq,
        intervalCount: cleanInterval,
        startDate: cleanStart,
        nextDueDate: cleanNextDue,
        endDate: cleanEnd,
        autoLog: data.autoLog !== undefined ? Boolean(data.autoLog) : Boolean(existing.auto_log),
        isActive: data.isActive !== undefined ? Boolean(data.isActive) : Boolean(existing.is_active),
        note: data.note !== undefined ? (data.note ? String(data.note).trim() : null) : existing.note,
    });

    const updated = await getRecurringById(id, userId);
    return formatRecurringRecord(updated, getTodayIso());
};

const toggleRecurringRule = async (id, userId) => {
    const existing = await getRecurringById(id, userId);
    if (!existing) {
        throw createHttpError("Recurring rule not found", 404);
    }

    const nextActive = !Boolean(existing.is_active);
    await toggleRecurringStatus(id, userId, nextActive);
    const updated = await getRecurringById(id, userId);
    return formatRecurringRecord(updated, getTodayIso());
};

const payRecurringNow = async (id, userId) => {
    const existing = await getRecurringById(id, userId);
    if (!existing) {
        throw createHttpError("Recurring rule not found", 404);
    }

    const todayStr = getTodayIso();
    const currentDue = toIsoDate(existing.next_due_date) || todayStr;
    const endDate = toIsoDate(existing.end_date);
    const nextDue = advanceDate(currentDue, existing.frequency, existing.interval_count);
    const stillActive = !endDate || nextDue <= endDate;

    const claimed = await claimRecurringCycle({
        id: existing.id,
        userId,
        expectedNextDueDate: currentDue,
        newNextDueDate: nextDue,
        lastLoggedAt: todayStr,
        isActive: stillActive,
    });

    if (!claimed) {
        throw createHttpError("This recurring cycle is paused or already processed", 409);
    }

    const expenseNote = (
        existing.note
            ? `${existing.title} (${existing.note})`
            : `${existing.title} (Recurring)`
    ).slice(0, 255);

    await addExpense(userId, {
        categoryId: existing.category_id,
        accountId: existing.account_id || null,
        amount: Number(existing.amount),
        note: expenseNote,
        expenseDate: todayStr,
    });

    const updated = await getRecurringById(id, userId);
    return formatRecurringRecord(updated, todayStr);
};

const skipRecurringCycle = async (id, userId) => {
    const existing = await getRecurringById(id, userId);
    if (!existing) {
        throw createHttpError("Recurring rule not found", 404);
    }

    const todayStr = getTodayIso();
    const currentDue = toIsoDate(existing.next_due_date) || todayStr;
    const endDate = toIsoDate(existing.end_date);
    const nextDue = advanceDate(currentDue, existing.frequency, existing.interval_count);
    const stillActive = !endDate || nextDue <= endDate;

    const claimed = await claimRecurringCycle({
        id: existing.id,
        userId,
        expectedNextDueDate: currentDue,
        newNextDueDate: nextDue,
        lastLoggedAt: toIsoDate(existing.last_logged_at),
        isActive: stillActive,
    });

    if (!claimed) {
        throw createHttpError("This recurring cycle is paused or already processed", 409);
    }

    const updated = await getRecurringById(id, userId);
    return formatRecurringRecord(updated, todayStr);
};

const removeRecurringRule = async (id, userId) => {
    const result = await deleteRecurring(id, userId);
    if (result.affectedRows === 0) {
        throw createHttpError("Recurring rule not found", 404);
    }
    return {
        success: true,
        message: "Recurring rule deleted successfully",
    };
};

module.exports = {
    processDueRecurringExpenses,
    fetchRecurringOverviewOnly,
    fetchRecurringDashboard,
    addRecurringRule,
    editRecurringRule,
    toggleRecurringRule,
    payRecurringNow,
    skipRecurringCycle,
    removeRecurringRule,
};
