const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const monthRegex = /^\d{4}-(0[1-9]|1[0-2])$/;
const MAX_MONEY_AMOUNT = 99999999.99;

const isValidIsoDate = (value) => {
    if (!value || typeof value !== "string" || !isoDateRegex.test(value)) {
        return false;
    }
    const [year, month, day] = value.split("-").map(Number);
    const dt = new Date(Date.UTC(year, month - 1, day));
    return (
        dt.getUTCFullYear() === year &&
        dt.getUTCMonth() === month - 1 &&
        dt.getUTCDate() === day
    );
};

const isValidPositiveMoney = (value) => {
    if (value === undefined || value === null || value === "") return false;
    const num = Number(value);
    return Number.isFinite(num) && num > 0 && num <= MAX_MONEY_AMOUNT;
};

const normalizeReceiptMime = (mime) => {
    const clean = String(mime || "").trim().toLowerCase();
    return clean === "image/jpg" ? "image/jpeg" : clean;
};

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

    if (!isValidPositiveMoney(amount)) {
        errors.push(`amount must be a positive finite number up to ${MAX_MONEY_AMOUNT}`);
    }
    if (!isValidIsoDate(expenseDate)) {
        errors.push("expenseDate must be a valid calendar date in YYYY-MM-DD format");
    }
    if (note && (typeof note !== "string" || note.length > 255)) {
        errors.push("note must be a string up to 255 characters");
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

    if (!isValidPositiveMoney(monthly_limit)) {
        errors.push(`monthly_limit must be a positive finite number up to ${MAX_MONEY_AMOUNT}`);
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
    if (!isValidPositiveMoney(amount)) {
        errors.push(`amount must be a positive finite number up to ${MAX_MONEY_AMOUNT}`);
    }
    if (!isValidIsoDate(incomeDate)) {
        errors.push("incomeDate must be a valid calendar date in YYYY-MM-DD format");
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
    if (!isValidPositiveMoney(amount)) {
        errors.push(`amount must be a positive finite number up to ${MAX_MONEY_AMOUNT}`);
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
    if (!isValidIsoDate(startDate)) {
        errors.push("startDate must be a valid calendar date in YYYY-MM-DD format");
    }
    if (nextDueDate && !isValidIsoDate(nextDueDate)) {
        errors.push("nextDueDate must be a valid calendar date in YYYY-MM-DD format");
    }
    if (endDate && !isValidIsoDate(endDate)) {
        errors.push("endDate must be a valid calendar date in YYYY-MM-DD format");
    }
    if (endDate && startDate && isValidIsoDate(endDate) && isValidIsoDate(startDate) && endDate < startDate) {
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
    if (
        openingBalance !== undefined &&
        openingBalance !== "" &&
        (!Number.isFinite(Number(openingBalance)) || Math.abs(Number(openingBalance)) > MAX_MONEY_AMOUNT)
    ) {
        errors.push("openingBalance must be a valid finite number");
    }
    if (
        creditLimit !== undefined &&
        creditLimit !== null &&
        creditLimit !== "" &&
        !isValidPositiveMoney(creditLimit)
    ) {
        errors.push("creditLimit must be a positive finite number");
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
    if (!isValidPositiveMoney(amount)) {
        errors.push(`amount must be a positive finite number up to ${MAX_MONEY_AMOUNT}`);
    }
    if (!isValidIsoDate(transferDate)) {
        errors.push("transferDate must be a valid calendar date in YYYY-MM-DD format");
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
    if (!isValidPositiveMoney(targetAmount)) {
        errors.push(`targetAmount must be a positive finite number up to ${MAX_MONEY_AMOUNT}`);
    }
    if (
        initialSavedAmount !== undefined &&
        initialSavedAmount !== "" &&
        (!Number.isFinite(Number(initialSavedAmount)) || Number(initialSavedAmount) < 0 || Number(initialSavedAmount) > MAX_MONEY_AMOUNT)
    ) {
        errors.push("initialSavedAmount cannot be negative");
    }
    if (targetDate && !isValidIsoDate(targetDate)) {
        errors.push("targetDate must be a valid calendar date in YYYY-MM-DD format");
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
    if (!isValidPositiveMoney(amount)) {
        errors.push(`amount must be a positive finite number up to ${MAX_MONEY_AMOUNT}`);
    }
    if (!isValidIsoDate(transactionDate)) {
        errors.push("transactionDate must be a valid calendar date in YYYY-MM-DD format");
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
        if (!isValidPositiveMoney(row.amount)) {
            return badRequest(res, [`Row ${i + 1}: amount must be a positive finite number up to ${MAX_MONEY_AMOUNT}`]);
        }
        if (!isValidIsoDate(row.expenseDate)) {
            return badRequest(res, [`Row ${i + 1}: expenseDate must be a valid calendar date in YYYY-MM-DD format`]);
        }
        if (row.note && (typeof row.note !== "string" || row.note.length > 255)) {
            return badRequest(res, [`Row ${i + 1}: note must be up to 255 characters`]);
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
    if (!isValidPositiveMoney(totalAmount)) {
        errors.push(`totalAmount must be a positive finite number up to ${MAX_MONEY_AMOUNT}`);
    }
    if (!splitType || !ALLOWED_SPLIT_TYPES.includes(String(splitType).toLowerCase())) {
        errors.push("splitType must be equal, exact, percentage, or udhar");
    }
    if (!isValidIsoDate(transactionDate)) {
        errors.push("transactionDate must be a valid calendar date in YYYY-MM-DD format");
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
    if (!isValidPositiveMoney(amount)) {
        errors.push(`amount must be a positive finite number up to ${MAX_MONEY_AMOUNT}`);
    }
    if (!isValidIsoDate(settlementDate)) {
        errors.push("settlementDate must be a valid calendar date in YYYY-MM-DD format");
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

    const normalizedMime = normalizeReceiptMime(mimeType);
    if (!fileName || typeof fileName !== "string" || fileName.trim().length > 180) {
        errors.push("fileName is required and must be up to 180 characters");
    }
    if (!mimeType || !ALLOWED_RECEIPT_MIMES.includes(String(mimeType).toLowerCase())) {
        errors.push("mimeType must be image/jpeg, image/png, image/webp, or application/pdf");
    }

    const dataUrlMatch =
        typeof dataUrl === "string"
            ? dataUrl.match(/^data:([a-z0-9.+-]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/i)
            : null;
    if (!dataUrlMatch || dataUrl.length > 3500000) {
        errors.push("dataUrl must be a valid base64 data URL under 2.5MB");
    } else {
        const embeddedMime = normalizeReceiptMime(dataUrlMatch[1]);
        if (!ALLOWED_RECEIPT_MIMES.includes(embeddedMime) || (normalizedMime && embeddedMime !== normalizedMime)) {
            errors.push("dataUrl MIME type does not match allowed receipt mimeType");
        }
    }

    if (errors.length) return badRequest(res, errors);
    return next();
};

const validateNumericIdParam = (paramKey) => (req, res, next) => {
    const value = req.params?.[paramKey];
    const clean = typeof value === "string" ? value.trim() : String(value ?? "");
    const num = Number(clean);
    if (!clean || !/^\d+$/.test(clean) || !Number.isInteger(num) || num <= 0) {
        return badRequest(res, [`${paramKey} must be a positive integer`]);
    }
    return next();
};

const validateCategoryBudgetBody = (req, res, next) => {
    const { categoryId, monthly_limit, month } = req.body || {};
    const errors = [];

    if (!categoryId || !Number.isInteger(Number(categoryId)) || Number(categoryId) <= 0) {
        errors.push("categoryId must be a valid positive integer");
    }
    if (!isValidPositiveMoney(monthly_limit)) {
        errors.push(`monthly_limit must be a positive finite number up to ${MAX_MONEY_AMOUNT}`);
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
