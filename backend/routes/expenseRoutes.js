const express = require('express');
const router = express.Router();

const authMiddleware = require('../middleware/authMiddleware');
const {
    validateExpenseBody,
    validateNumericIdParam,
    validateBulkDeleteBody,
    validateExpenseImportBody,
    validateReceiptBody,
} = require("../middleware/validateRequest");

const {
    create,
    getAll,
    remove,
    bulkRemove,
    checkImport,
    bulkImport,
    edit,
    getByCategory,
    exportExpenses,
    getReceipt,
    uploadReceipt,
    removeReceipt,
} = require('../controllers/expenseController');

// 🔐 Apply auth middleware to all routes
router.use(authMiddleware);

// ➕ ADD EXPENSE
router.post('/', validateExpenseBody, create);

// 📥 GET ALL EXPENSES
router.get('/', getAll);

// 📤 Export expenses
router.get('/export', exportExpenses);

// 🗑️ Bulk delete expenses
router.post('/bulk-delete', validateBulkDeleteBody, bulkRemove);

// 📥 Bulk import expenses & duplicate check
router.post('/import/check', validateExpenseImportBody, checkImport);
router.post('/import', validateExpenseImportBody, bulkImport);

// 🔥 Get expenses with category name (👈 upar lao)
router.get('/category/:categoryId', validateNumericIdParam("categoryId"), getByCategory);

// 📎 Expense receipts
router.get('/:id/receipt', validateNumericIdParam("id"), getReceipt);
router.post('/:id/receipt', validateNumericIdParam("id"), validateReceiptBody, uploadReceipt);
router.delete('/:id/receipt', validateNumericIdParam("id"), removeReceipt);

// ✏️ UPDATE EXPENSE
router.put('/:id', validateNumericIdParam("id"), validateExpenseBody, edit);

// ❌ DELETE EXPENSE
router.delete('/:id', validateNumericIdParam("id"), remove);

module.exports = router;