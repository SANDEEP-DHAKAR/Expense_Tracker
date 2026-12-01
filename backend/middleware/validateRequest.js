const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const monthRegex = /^\d{4}-(0[1-9]|1[0-2])$/;

const badRequest = (res, errors) =>
    res.status(400).json({
        success: false,
        message: errors.length > 0 ? errors[0] : "Validation failed",
        errors,
    });

const validateSignup = (req, res, next) => {
    const { name, email, password } = req.body || {};
    const errors = [];

    if (!name || typeof name !== "string" || name.trim().length < 2) {
        errors.push("Name must be at least 2 characters");
    }
    if (!email || typeof email !== "string" || !emailRegex.test(email.trim())) {
        errors.push("Valid email is required");
    }
    if (!password || typeof password !== "string" || password.length < 8) {
        errors.push("Please enter at least 8 character password");
    }

    if (errors.length) return badRequest(res, errors);
    return next();
};

const validateLogin = (req, res, next) => {
    const { email, password } = req.body || {};
    const errors = [];

    if (!email || typeof email !== "string" || !emailRegex.test(email.trim())) {
        errors.push("Valid email is required");
    }
    if (!password || typeof password !== "string") {
        errors.push("Password is required");
    }

    if (errors.length) return badRequest(res, errors);
    return next();
};

const validateRefreshOrLogout = (req, res, next) => {
    const { refreshToken } = req.body || {};
    if (!refreshToken || typeof refreshToken !== "string") {
        return badRequest(res, ["refreshToken is required"]);
    }
    return next();
};

const validateGoogleAuth = (req, res, next) => {
    const { idToken } = req.body || {};
    if (!idToken || typeof idToken !== "string") {
        return badRequest(res, ["Google idToken is required"]);
    }
    return next();
};

const validateExpenseBody = (req, res, next) => {
    const { amount, expenseDate, note } = req.body || {};
    const errors = [];

    if (amount === undefined || Number.isNaN(Number(amount)) || Number(amount) <= 0) {
        errors.push("amount must be a positive number");
    }
    if (!expenseDate || typeof expenseDate !== "string" || !isoDateRegex.test(expenseDate)) {
        errors.push("expenseDate must be in YYYY-MM-DD format");
    }
    if (note && (typeof note !== "string" || note.length > 500)) {
        errors.push("note must be a string up to 500 characters");
    }

    if (errors.length) return badRequest(res, errors);
    return next();
};

const validateCategoryBody = (req, res, next) => {
    const { name } = req.body || {};
    if (!name || typeof name !== "string" || !name.trim()) {
        return badRequest(res, ["Category name is required"]);
    }
    return next();
};

const validateBudgetBody = (req, res, next) => {
    const { monthly_limit, month } = req.body || {};
    const errors = [];

    if (monthly_limit === undefined || Number.isNaN(Number(monthly_limit)) || Number(monthly_limit) <= 0) {
        errors.push("monthly_limit must be a positive number");
    }
    if (!month || typeof month !== "string" || !monthRegex.test(month)) {
        errors.push("month must be in YYYY-MM format");
    }

    if (errors.length) return badRequest(res, errors);
    return next();
};

const validateIncomeBody = (req, res, next) => {
    const { source, amount, incomeDate, note } = req.body || {};
    const errors = [];

    if (!source || typeof source !== "string" || !source.trim() || source.trim().length > 100) {
        errors.push("source is required and must be up to 100 characters");
    }
    if (amount === undefined || Number.isNaN(Number(amount)) || Number(amount) <= 0) {
        errors.push("amount must be a positive number");
    }
    if (!incomeDate || typeof incomeDate !== "string" || !isoDateRegex.test(incomeDate)) {
        errors.push("incomeDate must be in YYYY-MM-DD format");
    }
    if (note && (typeof note !== "string" || note.length > 255)) {
        errors.push("note must be a string up to 255 characters");
    }

    if (errors.length) return badRequest(res, errors);
    return next();
};

const ALLOWED_RECURRING_FREQUENCIES = ["daily", "weekly", "monthly", "yearly"];

const validateRecurringBody = (req, res, next) => {
    const {
        title,
        amount,
        frequency,
        intervalCount,
        startDate,
        nextDueDate,
        endDate,
        note,
    } = req.body || {};
    const errors = [];

    if (!title || typeof title !== "string" || !title.trim() || title.trim().length > 120) {
        errors.push("title is required and must be up to 120 characters");
    }
    if (amount === undefined || Number.isNaN(Number(amount)) || Number(amount) <= 0) {
        errors.push("amount must be a positive number");
    }
    if (!frequency || !ALLOWED_RECURRING_FREQUENCIES.includes(String(frequency).toLowerCase())) {
        errors.push("frequency must be one of daily, weekly, monthly, yearly");
    }
    if (
        intervalCount !== undefined &&
        (!Number.isInteger(Number(intervalCount)) || Number(intervalCount) < 1 || Number(intervalCount) > 365)
    ) {
        errors.push("intervalCount must be an integer between 1 and 365");
    }
    if (!startDate || typeof startDate !== "string" || !isoDateRegex.test(startDate)) {
        errors.push("startDate must be in YYYY-MM-DD format");
    }
    if (nextDueDate && (typeof nextDueDate !== "string" || !isoDateRegex.test(nextDueDate))) {
        errors.push("nextDueDate must be in YYYY-MM-DD format");
    }
    if (endDate && (typeof endDate !== "string" || !isoDateRegex.test(endDate))) {
        errors.push("endDate must be in YYYY-MM-DD format");
    }
    if (endDate && startDate && isoDateRegex.test(endDate) && isoDateRegex.test(startDate) && endDate < startDate) {
        errors.push("endDate cannot be earlier than startDate");
    }
    if (note && (typeof note !== "string" || note.length > 255)) {
        errors.push("note must be a string up to 255 characters");
    }

    if (errors.length) return badRequest(res, errors);
    return next();
};

const ALLOWED_ACCOUNT_TYPES = ["cash", "upi", "bank", "credit_card", "wallet"];

const validateAccountBody = (req, res, next) => {
    const { name, type, openingBalance, creditLimit } = req.body || {};
    const errors = [];

    if (!name || typeof name !== "string" || !name.trim() || name.trim().length > 80) {
        errors.push("Account name is required and must be up to 80 characters");
    }
    if (!type || !ALLOWED_ACCOUNT_TYPES.includes(String(type).toLowerCase())) {
        errors.push("type must be one of cash, upi, bank, credit_card, wallet");
    }
    if (openingBalance !== undefined && openingBalance !== "" && Number.isNaN(Number(openingBalance))) {
        errors.push("openingBalance must be a valid number");
    }
    if (
        creditLimit !== undefined &&
        creditLimit !== null &&
        creditLimit !== "" &&
        (Number.isNaN(Number(creditLimit)) || Number(creditLimit) <= 0)
    ) {
        errors.push("creditLimit must be a positive number");
    }

    if (errors.length) return badRequest(res, errors);
    return next();
};

const validateTransferBody = (req, res, next) => {
    const { fromAccountId, toAccountId, amount, transferDate, note } = req.body || {};
    const errors = [];

    if (!fromAccountId || !Number.isInteger(Number(fromAccountId)) || Number(fromAccountId) <= 0) {
        errors.push("fromAccountId must be a valid positive integer");
    }
    if (!toAccountId || !Number.isInteger(Number(toAccountId)) || Number(toAccountId) <= 0) {
        errors.push("toAccountId must be a valid positive integer");
    }
    if (fromAccountId && toAccountId && Number(fromAccountId) === Number(toAccountId)) {
        errors.push("Source and destination accounts must be different");
    }
    if (amount === undefined || Number.isNaN(Number(amount)) || Number(amount) <= 0) {
        errors.push("amount must be a positive number");
    }
    if (!transferDate || typeof transferDate !== "string" || !isoDateRegex.test(transferDate)) {
        errors.push("transferDate must be in YYYY-MM-DD format");
    }
    if (note && (typeof note !== "string" || note.length > 255)) {
        errors.push("note must be a string up to 255 characters");
    }

    if (errors.length) return badRequest(res, errors);
    return next();
};

const ALLOWED_GOAL_PRIORITIES = ["high", "medium", "low"];
const ALLOWED_GOAL_STATUSES = ["active", "completed", "paused"];
const ALLOWED_GOAL_TX_TYPES = ["deposit", "withdraw"];

const validateGoalBody = (req, res, next) => {
    const {
        title,
        targetAmount,
        initialSavedAmount,
        targetDate,
        priority,
        status,
        note,
    } = req.body || {};
    const errors = [];

    if (!title || typeof title !== "string" || !title.trim() || title.trim().length > 120) {
        errors.push("Goal title is required and must be up to 120 characters");
    }
    if (targetAmount === undefined || Number.isNaN(Number(targetAmount)) || Number(targetAmount) <= 0) {
        errors.push("targetAmount must be a positive number");
    }
    if (
        initialSavedAmount !== undefined &&
        initialSavedAmount !== "" &&
        (Number.isNaN(Number(initialSavedAmount)) || Number(initialSavedAmount) < 0)
    ) {
        errors.push("initialSavedAmount cannot be negative");
    }
    if (targetDate && (typeof targetDate !== "string" || !isoDateRegex.test(targetDate))) {
        errors.push("targetDate must be in YYYY-MM-DD format");
    }
    if (priority && !ALLOWED_GOAL_PRIORITIES.includes(String(priority).toLowerCase())) {
        errors.push("priority must be high, medium, or low");
    }
    if (status && !ALLOWED_GOAL_STATUSES.includes(String(status).toLowerCase())) {
        errors.push("status must be active, completed, or paused");
    }
    if (note && (typeof note !== "string" || note.length > 255)) {
        errors.push("note must be a string up to 255 characters");
    }

    if (errors.length) return badRequest(res, errors);
    return next();
};

const validateGoalTransactionBody = (req, res, next) => {
    const { type, amount, transactionDate, note } = req.body || {};
    const errors = [];

    if (!type || !ALLOWED_GOAL_TX_TYPES.includes(String(type).toLowerCase())) {
        errors.push("type must be deposit or withdraw");
    }
    if (amount === undefined || Number.isNaN(Number(amount)) || Number(amount) <= 0) {
        errors.push("amount must be a positive number");
    }
    if (!transactionDate || typeof transactionDate !== "string" || !isoDateRegex.test(transactionDate)) {
        errors.push("transactionDate must be in YYYY-MM-DD format");
    }
    if (note && (typeof note !== "string" || note.length > 255)) {
        errors.push("note must be a string up to 255 characters");
    }

    if (errors.length) return badRequest(res, errors);
    return next();
};

const ALLOWED_CURRENCIES = ["INR", "USD", "EUR", "GBP"];
const upiRegex = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,32}$/;

const validateProfileUpdateBody = (req, res, next) => {
    const { name, currency, budgetAlertThreshold, upiId } = req.body || {};
    const errors = [];

    if (!name || typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100) {
        errors.push("Name must be between 2 and 100 characters");
    }
    if (currency && !ALLOWED_CURRENCIES.includes(String(currency).toUpperCase())) {
        errors.push("currency must be one of INR, USD, EUR, GBP");
    }
    if (
        budgetAlertThreshold !== undefined &&
        (!Number.isInteger(Number(budgetAlertThreshold)) ||
            Number(budgetAlertThreshold) < 50 ||
            Number(budgetAlertThreshold) > 99)
    ) {
        errors.push("budgetAlertThreshold must be an integer between 50 and 99");
    }
    if (upiId !== undefined && upiId !== null && String(upiId).trim() !== "") {
        const cleanUpi = String(upiId).trim();
        if (cleanUpi.length > 120 || !upiRegex.test(cleanUpi)) {
            errors.push("Invalid UPI ID format (example: username@okicici)");
        }
    }

    if (errors.length) return badRequest(res, errors);
    return next();
};

const validateUpiUpdateBody = (req, res, next) => {
    const { upiId } = req.body || {};
    const cleanUpi = upiId !== undefined && upiId !== null ? String(upiId).trim() : "";

    if (cleanUpi && (cleanUpi.length > 120 || !upiRegex.test(cleanUpi))) {
        return badRequest(res, ["Invalid UPI ID format (example: username@okicici)"]);
    }

    return next();
};

const validateChangePasswordBody = (req, res, next) => {
    const { currentPassword, newPassword } = req.body || {};
    const errors = [];

    if (!currentPassword || typeof currentPassword !== "string") {
        errors.push("currentPassword is required");
    }
    if (!newPassword || typeof newPassword !== "string" || newPassword.length < 8) {
        errors.push("newPassword must be at least 8 characters");
    }
    if (currentPassword && newPassword && currentPassword === newPassword) {
        errors.push("New password must be different from current password");
    }

    if (errors.length) return badRequest(res, errors);
    return next();
};

const validateExpenseImportBody = (req, res, next) => {
    const { rows } = req.body || {};
    if (!Array.isArray(rows) || rows.length === 0 || rows.length > 1000) {
        return badRequest(res, ["rows must be a non-empty array of up to 1000 expenses"]);
    }

    for (let i = 0; i < rows.length; i += 1) {
        const row = rows[i] || {};
        if (row.amount === undefined || Number.isNaN(Number(row.amount)) || Number(row.amount) <= 0) {
            return badRequest(res, [`Row ${i + 1}: amount must be a positive number`]);
        }
        if (!row.expenseDate || typeof row.expenseDate !== "string" || !isoDateRegex.test(row.expenseDate)) {
            return badRequest(res, [`Row ${i + 1}: expenseDate must be in YYYY-MM-DD format`]);
        }
        if (row.note && (typeof row.note !== "string" || row.note.length > 500)) {
            return badRequest(res, [`Row ${i + 1}: note must be up to 500 characters`]);
        }
    }

    return next();
};

const ALLOWED_SPLIT_TYPES = ["equal", "exact", "percentage", "udhar"];

const validateSplitContactBody = (req, res, next) => {
    const { name, phone, email, note } = req.body || {};
    const errors = [];

    if (!name || typeof name !== "string" || !name.trim() || name.trim().length > 100) {
        errors.push("Contact name is required and must be up to 100 characters");
    }
    if (phone && (typeof phone !== "string" || phone.length > 30)) {
        errors.push("phone must be up to 30 characters");
    }
    if (email && (typeof email !== "string" || !emailRegex.test(email.trim()))) {
        errors.push("Valid email is required");
    }
    if (note && (typeof note !== "string" || note.length > 255)) {
        errors.push("note must be up to 255 characters");
    }

    if (errors.length) return badRequest(res, errors);
    return next();
};

const validateSplitBillBody = (req, res, next) => {
    const { title, totalAmount, splitType, transactionDate, note } = req.body || {};
    const errors = [];

    if (!title || typeof title !== "string" || !title.trim() || title.trim().length > 150) {
        errors.push("title is required and must be up to 150 characters");
    }
    if (totalAmount === undefined || Number.isNaN(Number(totalAmount)) || Number(totalAmount) <= 0) {
        errors.push("totalAmount must be a positive number");
    }
    if (!splitType || !ALLOWED_SPLIT_TYPES.includes(String(splitType).toLowerCase())) {
        errors.push("splitType must be equal, exact, percentage, or udhar");
    }
    if (!transactionDate || typeof transactionDate !== "string" || !isoDateRegex.test(transactionDate)) {
        errors.push("transactionDate must be in YYYY-MM-DD format");
    }
    if (note && (typeof note !== "string" || note.length > 255)) {
        errors.push("note must be up to 255 characters");
    }

    if (errors.length) return badRequest(res, errors);
    return next();
};

const validateSplitSettlementBody = (req, res, next) => {
    const { contactId, direction, amount, settlementDate, note } = req.body || {};
    const errors = [];

    if (!contactId || !Number.isInteger(Number(contactId)) || Number(contactId) <= 0) {
        errors.push("contactId must be a valid positive integer");
    }
    if (!direction || !["received", "paid"].includes(String(direction).toLowerCase())) {
        errors.push("direction must be received or paid");
    }
    if (amount === undefined || Number.isNaN(Number(amount)) || Number(amount) <= 0) {
        errors.push("amount must be a positive number");
    }
    if (!settlementDate || typeof settlementDate !== "string" || !isoDateRegex.test(settlementDate)) {
        errors.push("settlementDate must be in YYYY-MM-DD format");
    }
    if (note && (typeof note !== "string" || note.length > 255)) {
        errors.push("note must be up to 255 characters");
    }

    if (errors.length) return badRequest(res, errors);
    return next();
};

const ALLOWED_RECEIPT_MIMES = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "application/pdf",
];

const validateReceiptBody = (req, res, next) => {
    const { fileName, mimeType, dataUrl } = req.body || {};
    const errors = [];

    if (!fileName || typeof fileName !== "string" || fileName.trim().length > 180) {
        errors.push("fileName is required and must be up to 180 characters");
    }
    if (!mimeType || !ALLOWED_RECEIPT_MIMES.includes(String(mimeType).toLowerCase())) {
        errors.push("mimeType must be image/jpeg, image/png, image/webp, or application/pdf");
    }
    if (
        !dataUrl ||
        typeof dataUrl !== "string" ||
        !dataUrl.startsWith("data:") ||
        dataUrl.length > 3500000
    ) {
        errors.push("dataUrl must be a valid base64 data URL under 2.5MB");
    }

    if (errors.length) return badRequest(res, errors);
    return next();
};

const validateNumericIdParam = (paramKey) => (req, res, next) => {
    const value = req.params?.[paramKey];
    if (!value || Number.isNaN(Number(value)) || Number(value) <= 0) {
        return badRequest(res, [`${paramKey} must be a positive number`]);
    }
    return next();
};

const validateCategoryBudgetBody = (req, res, next) => {
    const { categoryId, monthly_limit, month } = req.body || {};
    const errors = [];

    if (!categoryId || !Number.isInteger(Number(categoryId)) || Number(categoryId) <= 0) {
        errors.push("categoryId must be a valid positive integer");
    }
    if (monthly_limit === undefined || Number.isNaN(Number(monthly_limit)) || Number(monthly_limit) <= 0) {
        errors.push("monthly_limit must be a positive number");
    }
    if (!month || typeof month !== "string" || !monthRegex.test(month)) {
        errors.push("month must be in YYYY-MM format");
    }

    if (errors.length) return badRequest(res, errors);
    return next();
};

const validateBulkDeleteBody = (req, res, next) => {
    const { ids } = req.body || {};
    if (!Array.isArray(ids) || ids.length === 0 || ids.length > 500) {
        return badRequest(res, ["ids must be a non-empty array of up to 500 IDs"]);
    }
    const invalid = ids.some((id) => !Number.isInteger(Number(id)) || Number(id) <= 0);
    if (invalid) {
        return badRequest(res, ["All ids must be positive integers"]);
    }
    return next();
};

const validateUserStatusBody = (req, res, next) => {
    const { isSuspended } = req.body || {};
    if (typeof isSuspended !== "boolean") {
        return badRequest(res, ["isSuspended must be a boolean"]);
    }
    return next();
};

const ALLOWED_BROADCAST_TYPES = new Set([
    "announcement",
    "info",
    "warning",
    "success",
    "danger",
]);

const validateAdminBroadcastBody = (req, res, next) => {
    const { title, message, type } = req.body || {};
    const errors = [];

    if (!title || typeof title !== "string" || !title.trim() || title.trim().length > 140) {
        errors.push("title is required and must be up to 140 characters");
    }
    if (!message || typeof message !== "string" || !message.trim() || message.trim().length > 1000) {
        errors.push("message is required and must be up to 1000 characters");
    }
    if (type !== undefined && !ALLOWED_BROADCAST_TYPES.has(String(type).toLowerCase())) {
        errors.push("type must be announcement, info, warning, success, or danger");
    }

    if (errors.length) return badRequest(res, errors);
    return next();
};

module.exports = {
    validateSignup,
    validateLogin,
    validateRefreshOrLogout,
    validateGoogleAuth,
    validateExpenseBody,
    validateIncomeBody,
    validateCategoryBody,
    validateBudgetBody,
    validateCategoryBudgetBody,
    validateRecurringBody,
    validateAccountBody,
    validateTransferBody,
    validateGoalBody,
    validateGoalTransactionBody,
    validateProfileUpdateBody,
    validateUpiUpdateBody,
    validateChangePasswordBody,
    validateExpenseImportBody,
    validateSplitContactBody,
    validateSplitBillBody,
    validateSplitSettlementBody,
    validateReceiptBody,
    validateUserStatusBody,
    validateAdminBroadcastBody,
    validateNumericIdParam,
    validateBulkDeleteBody,
};
