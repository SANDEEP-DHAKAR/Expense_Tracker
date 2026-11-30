const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const {
    validateIncomeBody,
    validateNumericIdParam,
} = require("../middleware/validateRequest");
const {
    create,
    getAll,
    getSummary,
    exportIncomes,
    edit,
    remove,
} = require("../controllers/incomeController");

router.use(authMiddleware);

router.post("/", validateIncomeBody, create);
router.get("/", getAll);
router.get("/summary", getSummary);
router.get("/export", exportIncomes);
router.put("/:id", validateNumericIdParam("id"), validateIncomeBody, edit);
router.delete("/:id", validateNumericIdParam("id"), remove);

module.exports = router;
