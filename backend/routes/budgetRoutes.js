const express = require('express');
const router = express.Router();

const {
    setBudget,
    getBudget,
    getBudgetHistory,
    getCategoryBudgets,
    setCategoryBudget,
    deleteCategoryBudget,
} = require('../controllers/budgetController');
const authMiddleware = require('../middleware/authMiddleware');
const {
    validateBudgetBody,
    validateCategoryBudgetBody,
    validateNumericIdParam,
} = require("../middleware/validateRequest");

// 🔐 Apply auth to all routes
router.use(authMiddleware);

// ➕ Set Budget
router.post('/', validateBudgetBody, setBudget);

// 📊 Get Budget
router.get('/', getBudget);

// 🧾 Get budget history
router.get('/history', getBudgetHistory);

// 📂 Category-Wise Budgets
router.get('/categories', getCategoryBudgets);
router.post('/categories', validateCategoryBudgetBody, setCategoryBudget);
router.delete('/categories/:id', validateNumericIdParam("id"), deleteCategoryBudget);

module.exports = router;