const {
    addExpense,
    fetchExpenses,
    exportExpenses: exportExpensesService,
    removeExpense,
    removeBulkExpenses,
    checkImportDuplicates,
    importExpensesBatch,
    editExpense,
    fetchExpensesByCategory,
    fetchExpenseReceipt,
    saveExpenseReceipt,
    removeExpenseReceipt,
} = require("../services/expenseService");

// ➕ CREATE EXPENSE
const create = async (req, res) => {
    try {
        const userId = req.user.id;

        const result = await addExpense(userId, req.body);

        return res.status(201).json({
            success: true,
            message: "Expense added successfully",
            data: result
        });
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message
        });
    }
};

// 📥 GET ALL EXPENSES (FILTER + PAGINATION)
const getAll = async (req, res) => {
    try {
        const userId = req.user.id;

        const result = await fetchExpenses(userId, req.query);

        return res.status(200).json({
            success: true,
            ...result
        });
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message
        });
    }
};

// 📊 GET EXPENSES BY CATEGORY
const getByCategory = async (req, res) => {
    try {
        const userId = req.user.id;
        const categoryId = req.params.categoryId;

        const result = await fetchExpensesByCategory(userId, categoryId);

        return res.status(200).json({
            success: true,
            count: result.length,
            data: result
        });
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message
        });
    }
};

// ✏️ UPDATE EXPENSE
const edit = async (req, res) => {
    try {
        const userId = req.user.id;
        const expenseId = req.params.id;

        const result = await editExpense(expenseId, userId, req.body);

        return res.status(200).json({
            success: true,
            message: "Expense updated successfully",
            data: result
        });

    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message
        });
    }
};

const formatDateCell = (val) => {
    if (!val) return '';
    if (typeof val === 'string') return val.slice(0, 10);
    if (val instanceof Date && !Number.isNaN(val.getTime())) {
        const y = val.getFullYear();
        const m = String(val.getMonth() + 1).padStart(2, '0');
        const d = String(val.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }
    return String(val).slice(0, 10);
};

const formatCsvCell = (val) => {
    let str = String(val ?? '');
    if (/^[=+\-@\t\r]/.test(str)) {
        str = `'${str}`;
    }
    return `"${str.replace(/"/g, '""')}"`;
};

// 📤 EXPORT EXPENSES
const exportExpenses = async (req, res) => {
    try {
        const userId = req.user.id;
        const data = await exportExpensesService(userId, req.query);

        const header = [
            'Expense ID',
            'Amount',
            'Note',
            'Category',
            'Payment Account',
            'Expense Date',
            'Created At'
        ];

        const rows = data.map((row) => [
            row.id,
            row.amount,
            row.note || '',
            row.category_name || '',
            row.account_name || '',
            formatDateCell(row.expense_date),
            row.created_at ? new Date(row.created_at).toISOString() : ''
        ]);

        const csv = [header, ...rows]
            .map((line) => line.map(formatCsvCell).join(','))
            .join('\n');

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename="expenses-export.csv"');
        res.send(csv);
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message
        });
    }
};

// ❌ DELETE EXPENSE
const remove = async (req, res) => {
    try {
        const userId = req.user.id;
        const expenseId = req.params.id;

        const result = await removeExpense(expenseId, userId);

        return res.status(200).json(result);
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message
        });
    }
};

// 🗑️ BULK DELETE EXPENSES
const bulkRemove = async (req, res) => {
    try {
        const result = await removeBulkExpenses(req.body.ids, req.user.id);
        return res.status(200).json(result);
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message
        });
    }
};

// 🔍 CHECK CSV IMPORT DUPLICATES
const checkImport = async (req, res) => {
    try {
        const data = await checkImportDuplicates(req.user.id, req.body.rows);
        return res.status(200).json({
            success: true,
            data,
        });
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

// 📥 BULK IMPORT EXPENSES
const bulkImport = async (req, res) => {
    try {
        const result = await importExpensesBatch(
            req.user.id,
            req.body.rows,
            req.body.accountId || null
        );
        return res.status(201).json(result);
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

// 📄 GET EXPENSE RECEIPT
const getReceipt = async (req, res) => {
    try {
        const data = await fetchExpenseReceipt(req.params.id, req.user.id);
        return res.status(200).json({
            success: true,
            data,
        });
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

// 📎 UPLOAD / REPLACE EXPENSE RECEIPT
const uploadReceipt = async (req, res) => {
    try {
        const result = await saveExpenseReceipt(req.params.id, req.user.id, req.body);
        return res.status(200).json(result);
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

// 🗑️ DELETE EXPENSE RECEIPT
const removeReceipt = async (req, res) => {
    try {
        const result = await removeExpenseReceipt(req.params.id, req.user.id);
        return res.status(200).json(result);
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

module.exports = {
    create,
    getAll,
    exportExpenses,
    remove,
    bulkRemove,
    checkImport,
    bulkImport,
    edit,
    getByCategory,
    getReceipt,
    uploadReceipt,
    removeReceipt,
};