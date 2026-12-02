const db = require("../config/db");

const {
    createExpense,
    getExpenses,
    getExpensesForExport,
    deleteExpense,
    bulkDeleteExpenses,
    findExpensesInDateRange,
    bulkCreateExpenses,
    updateExpense,
    getExpensesByCategory,
    getExpenseByIdForUser,
    upsertExpenseReceipt,
    getExpenseReceipt,
    deleteExpenseReceipt,
} = require("../models/expenseModel");

const ALLOWED_RECEIPT_MIMES = new Set([
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "application/pdf",
]);

const normalizeMimeAlias = (mime) => {
    const clean = String(mime || "").trim().toLowerCase();
    return clean === "image/jpg" ? "image/jpeg" : clean;
};

const assertCategoryAccess = async (categoryId, userId) => {
    if (!categoryId) return null;
    const cleanId = Number(categoryId);
    if (!Number.isInteger(cleanId) || cleanId <= 0) {
        const err = new Error("Invalid category ID");
        err.status = 400;
        throw err;
    }
    const [rows] = await db.query(
        `SELECT id FROM categories WHERE id = ? AND (user_id IS NULL OR user_id = ?) LIMIT 1`,
        [cleanId, userId]
    );
    if (!rows.length) {
        const err = new Error("Selected category not found");
        err.status = 404;
        throw err;
    }
    return cleanId;
};

const normalizeReceiptPayload = (receipt) => {
    if (!receipt || typeof receipt !== "object") {
        const err = new Error("Valid receipt payload is required");
        err.status = 400;
        throw err;
    }

    const fileName = String(receipt.fileName || "").trim();
    const mimeType = String(receipt.mimeType || "").trim().toLowerCase();
    const dataUrl = String(receipt.dataUrl || "");

    if (!fileName || fileName.length > 180) {
        const err = new Error("Receipt fileName must be 1 to 180 characters");
        err.status = 400;
        throw err;
    }

    if (!ALLOWED_RECEIPT_MIMES.has(mimeType)) {
        const err = new Error("Unsupported receipt type. Use JPG, PNG, WEBP, or PDF.");
        err.status = 400;
        throw err;
    }

    const dataUrlMatch = dataUrl.match(/^data:([a-z0-9.+-]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/i);
    if (!dataUrlMatch || dataUrl.length > 3500000) {
        const err = new Error("Receipt file must be a valid base64 data URL under 2.5MB");
        err.status = 400;
        throw err;
    }

    const embeddedMime = normalizeMimeAlias(dataUrlMatch[1]);
    if (!ALLOWED_RECEIPT_MIMES.has(embeddedMime) || embeddedMime !== normalizeMimeAlias(mimeType)) {
        const err = new Error("Receipt content MIME type mismatch");
        err.status = 400;
        throw err;
    }

    const parsedSize = Number(receipt.fileSize);
    const fileSize =
        Number.isFinite(parsedSize) && parsedSize > 0
            ? Math.round(parsedSize)
            : Math.round((dataUrl.length * 3) / 4);

    return { fileName, mimeType: normalizeMimeAlias(mimeType), fileSize, dataUrl };
};

const { createNotification } = require("./notificationService");
const { checkCategoryBudgetAlerts } = require("./budgetService");
const { assertAccountOwnership } = require("./accountService");
const { getUserPreferences } = require("./profileService");
const { findUserById } = require("../models/userModel");
const { sendBudgetAlertEmail } = require("../utils/sendEmail");

// ➕ ADD EXPENSE (WITH BUDGET ALERTS)
const addExpense = async (userId, data) => {
    const { categoryId, accountId, amount, note, expenseDate } = data;

    // ✅ VALIDATION
    if (!amount || Number(amount) <= 0) {
        const error = new Error("Valid amount required");
        error.status = 400;
        throw error;
    }

    if (!expenseDate) {
        const error = new Error("Expense date required");
        error.status = 400;
        throw error;
    }

    const verifiedAccountId = await assertAccountOwnership(accountId, userId);
    const verifiedCategoryId = await assertCategoryAccess(categoryId, userId);
    const normalizedNote = note ? String(note).trim().slice(0, 255) : null;
    const normalizedReceipt = data.receipt
        ? normalizeReceiptPayload(data.receipt)
        : null;

    const result = await createExpense(
        userId,
        verifiedCategoryId,
        amount,
        normalizedNote,
        expenseDate,
        verifiedAccountId
    );

    if (normalizedReceipt) {
        await upsertExpenseReceipt(userId, result.insertId, normalizedReceipt);
    }

    const monthKey = expenseDate.slice(0, 7);

    const [rows] = await db.query(
        `
        SELECT 
            b.monthly_limit,
            COALESCE(SUM(e.amount), 0) AS total_spent
        FROM budgets b
        LEFT JOIN expenses e 
            ON b.user_id = e.user_id 
            AND DATE_FORMAT(e.expense_date, '%Y-%m') = b.month
        WHERE b.user_id = ? AND b.month = ?
        GROUP BY b.monthly_limit
        `,
        [userId, monthKey]
    );

    let budget = 0;
    let spent = 0;
    let budgetPercentage = 0;
    let budgetExceeded = false;

    if (rows.length > 0) {
        const { monthly_limit, total_spent } = rows[0];
        budget = Number(monthly_limit);
        spent = Number(total_spent);
        budgetPercentage =
            monthly_limit > 0 ? (spent / monthly_limit) * 100 : 0;
        budgetExceeded = spent > monthly_limit;

        const prefs = await getUserPreferences(userId).catch(() => ({
            budget_alert_threshold: 80,
            email_alerts_enabled: false,
        }));
        const warnPct = Number(prefs?.budget_alert_threshold || 80);
        const warnRatio = Math.min(Math.max(warnPct / 100, 0.5), 0.99);

        const previousSpent = spent - Number(amount);
        const thresholds = [warnRatio, 1.0];
        const triggeredAlerts = [];

        thresholds.forEach((threshold) => {
            const previousCrossed = previousSpent >= monthly_limit * threshold;
            const currentlyCrossed = spent >= monthly_limit * threshold;

            if (!previousCrossed && currentlyCrossed) {
                const isExceeded = threshold === 1.0;
                const message = isExceeded
                    ? "Budget exceeded 100% 🚨"
                    : `Budget usage above ${warnPct}% ⚠️`;

                triggeredAlerts.push({
                    title: isExceeded ? "Monthly Budget Exceeded" : `Monthly Budget ${warnPct}% Warning`,
                    message,
                });

                createNotification(
                    userId,
                    isExceeded ? "danger" : "warning",
                    message
                ).catch(() => null);
            }
        });

        if (prefs?.email_alerts_enabled && triggeredAlerts.length > 0) {
            findUserById(userId)
                .then((u) => {
                    if (!u?.email) return;
                    const latest = triggeredAlerts[triggeredAlerts.length - 1];
                    return sendBudgetAlertEmail({
                        to: u.email,
                        userName: u.name,
                        title: latest.title,
                        message: `${latest.message} (Spent: ${spent} / Budget: ${budget})`,
                    });
                })
                .catch(() => null);
        }
    }

    if (categoryId) {
        checkCategoryBudgetAlerts(userId, categoryId, monthKey, amount).catch(() => null);
    }

    return {
        success: true,
        id: result.insertId,
        budget: {
            budget,
            spent,
            budgetExceeded,
            budgetPercentage: Number(Math.min(budgetPercentage, 100).toFixed(2))
        }
    };
};

// 📥 GET EXPENSES (PAGINATION + FILTER READY)
const fetchExpenses = async (userId, query) => {
    const result = await getExpenses(userId, query);

    return {
        success: true,
        ...result,
    };
};

// � EXPORT EXPENSES
const exportExpenses = async (userId, query) => {
    const rows = await getExpensesForExport(userId, query);
    return rows;
};

// �📊 GET EXPENSES BY CATEGORY
const fetchExpensesByCategory = async (userId, categoryId) => {
    if (!categoryId) {
        const error = new Error("Category ID required");
        error.status = 400;
        throw error;
    }

    const rows = await getExpensesByCategory(userId, categoryId);
    return rows;
};

// ✏️ UPDATE EXPENSE
const editExpense = async (id, userId, data) => {
    const { categoryId, accountId, amount, note, expenseDate } = data;

    if (!id) {
        const error = new Error("Expense ID required");
        error.status = 400;
        throw error;
    }

    if (!amount || Number(amount) <= 0) {
        const error = new Error("Valid amount required");
        error.status = 400;
        throw error;
    }

    if (!expenseDate) {
        const error = new Error("Expense date required");
        error.status = 400;
        throw error;
    }

    const verifiedAccountId =
        accountId === undefined
            ? undefined
            : accountId
              ? await assertAccountOwnership(accountId, userId)
              : null;
    const verifiedCategoryId = await assertCategoryAccess(categoryId, userId);
    const normalizedNote = note ? String(note).trim().slice(0, 255) : null;

    const result = await updateExpense(
        id,
        userId,
        verifiedCategoryId,
        amount,
        normalizedNote,
        expenseDate,
        verifiedAccountId
    );

    if (result.affectedRows === 0) {
        const error = new Error("Expense not found or unauthorized");
        error.status = 404;
        throw error;
    }

    return {
        success: true,
        message: "Expense updated successfully",
    };
};

// ❌ DELETE EXPENSE
const removeExpense = async (id, userId) => {
    if (!id) {
        const error = new Error("Expense ID required");
        error.status = 400;
        throw error;
    }

    const result = await deleteExpense(id, userId);

    if (result.affectedRows === 0) {
        const error = new Error("Expense not found or unauthorized");
        error.status = 404;
        throw error;
    }

    return {
        success: true,
        message: "Expense deleted successfully",
    };
};

// 🗑️ BULK DELETE EXPENSES
const removeBulkExpenses = async (ids, userId) => {
    const cleanIds = Array.from(
        new Set(
            (ids || [])
                .map((id) => Number(id))
                .filter((id) => Number.isInteger(id) && id > 0)
        )
    );

    if (cleanIds.length === 0) {
        const error = new Error("At least one valid expense ID is required");
        error.status = 400;
        throw error;
    }

    const result = await bulkDeleteExpenses(cleanIds, userId);

    return {
        success: true,
        deletedCount: result.affectedRows || 0,
        message: `${result.affectedRows || 0} expense(s) deleted successfully`,
    };
};

const normalizeNoteKey = (note) =>
    String(note || "")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, " ");

const checkImportDuplicates = async (userId, rows = []) => {
    if (!rows.length) return { results: [] };

    const dates = rows.map((r) => r.expenseDate).sort();
    const minDate = dates[0];
    const maxDate = dates[dates.length - 1];

    const existing = await findExpensesInDateRange(userId, minDate, maxDate);
    const dbByDateAmount = new Map();
    existing.forEach((exp) => {
        const key = `${exp.expense_date}|${Number(exp.amount).toFixed(2)}`;
        if (!dbByDateAmount.has(key)) dbByDateAmount.set(key, []);
        dbByDateAmount.get(key).push(exp);
    });

    const seenInFile = new Set();

    const results = rows.map((row, index) => {
        const key = `${row.expenseDate}|${Number(row.amount).toFixed(2)}`;
        const normNote = normalizeNoteKey(row.note);
        const matches = dbByDateAmount.get(key) || [];
        const exactDbMatch =
            matches.find((m) => normalizeNoteKey(m.note) === normNote) || matches[0] || null;

        const fileKey = `${key}|${normNote}`;
        const duplicateInFile = seenInFile.has(fileKey);
        seenInFile.add(fileKey);

        const isDuplicate = Boolean(exactDbMatch) || duplicateInFile;
        return {
            index,
            isDuplicate,
            reason: exactDbMatch
                ? `Matches existing ₹${Number(exactDbMatch.amount).toLocaleString("en-IN")} (${exactDbMatch.note || "No note"}) on ${exactDbMatch.expense_date}`
                : duplicateInFile
                  ? "Duplicate row inside CSV file"
                  : null,
        };
    });

    return { results };
};

const importExpensesBatch = async (userId, rows = [], defaultAccountId = null) => {
    const verifiedDefaultAcc = defaultAccountId
        ? await assertAccountOwnership(defaultAccountId, userId)
        : null;

    const [catRows] = await db.query(
        `SELECT id FROM categories WHERE user_id IS NULL OR user_id = ?`,
        [userId]
    );
    const validCatSet = new Set(catRows.map((c) => Number(c.id)));

    const prepared = rows.map((row) => ({
        categoryId:
            row.categoryId && validCatSet.has(Number(row.categoryId))
                ? Number(row.categoryId)
                : null,
        accountId: verifiedDefaultAcc,
        amount: Number(row.amount),
        note: row.note ? String(row.note).trim().slice(0, 255) : null,
        expenseDate: row.expenseDate,
    }));

    const { insertedCount } = await bulkCreateExpenses(userId, prepared);

    const affectedMonths = Array.from(
        new Set(prepared.map((r) => r.expenseDate.slice(0, 7)))
    );

    // Check monthly budget thresholds once per affected month (non-blocking)
    affectedMonths.forEach((monthKey) => {
        db.query(
            `SELECT b.monthly_limit, COALESCE(SUM(e.amount), 0) AS total_spent
             FROM budgets b
             LEFT JOIN expenses e
                ON b.user_id = e.user_id
               AND DATE_FORMAT(e.expense_date, '%Y-%m') = b.month
             WHERE b.user_id = ? AND b.month = ?
             GROUP BY b.monthly_limit`,
            [userId, monthKey]
        )
            .then(([bRows]) => {
                if (!bRows.length) return;
                const limit = Number(bRows[0].monthly_limit || 0);
                const spent = Number(bRows[0].total_spent || 0);
                if (limit > 0 && spent >= limit) {
                    createNotification(
                        userId,
                        "danger",
                        `Budget exceeded 100% in ${monthKey} after CSV import 🚨`
                    ).catch(() => null);
                }
            })
            .catch(() => null);
    });

    return {
        success: true,
        importedCount: insertedCount,
        affectedMonths,
        message: `${insertedCount} expense(s) imported successfully`,
    };
};

// 📄 GET RECEIPT FOR EXPENSE
const fetchExpenseReceipt = async (expenseId, userId) => {
    const expense = await getExpenseByIdForUser(expenseId, userId);
    if (!expense) {
        const error = new Error("Expense not found");
        error.status = 404;
        throw error;
    }

    const receipt = await getExpenseReceipt(expenseId, userId);
    if (!receipt) {
        const error = new Error("No receipt attached to this expense");
        error.status = 404;
        throw error;
    }

    return receipt;
};

// 📎 SAVE / REPLACE RECEIPT FOR EXPENSE
const saveExpenseReceipt = async (expenseId, userId, receiptData) => {
    const expense = await getExpenseByIdForUser(expenseId, userId);
    if (!expense) {
        const error = new Error("Expense not found");
        error.status = 404;
        throw error;
    }

    const normalized = normalizeReceiptPayload(receiptData);
    await upsertExpenseReceipt(userId, expenseId, normalized);
    const saved = await getExpenseReceipt(expenseId, userId);

    return {
        success: true,
        message: "Receipt saved successfully",
        data: saved,
    };
};

// 🗑️ REMOVE RECEIPT FROM EXPENSE
const removeExpenseReceipt = async (expenseId, userId) => {
    const expense = await getExpenseByIdForUser(expenseId, userId);
    if (!expense) {
        const error = new Error("Expense not found");
        error.status = 404;
        throw error;
    }

    const result = await deleteExpenseReceipt(expenseId, userId);
    if (result.affectedRows === 0) {
        const error = new Error("No receipt attached to this expense");
        error.status = 404;
        throw error;
    }

    return {
        success: true,
        message: "Receipt deleted successfully",
    };
};

module.exports = {
    addExpense,
    fetchExpenses,
    exportExpenses,
    fetchExpensesByCategory,
    removeExpense,
    removeBulkExpenses,
    checkImportDuplicates,
    importExpensesBatch,
    editExpense,
    fetchExpenseReceipt,
    saveExpenseReceipt,
    removeExpenseReceipt,
    assertCategoryAccess,
};