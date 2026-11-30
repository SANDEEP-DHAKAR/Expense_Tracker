const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const {
    validateGoalBody,
    validateGoalTransactionBody,
    validateNumericIdParam,
} = require("../middleware/validateRequest");
const {
    getAll,
    create,
    edit,
    addTransaction,
    deleteTransaction,
    remove,
} = require("../controllers/goalController");

router.use(authMiddleware);

router.get("/", getAll);
router.post("/", validateGoalBody, create);
router.put("/:id", validateNumericIdParam("id"), validateGoalBody, edit);
router.post(
    "/:id/transactions",
    validateNumericIdParam("id"),
    validateGoalTransactionBody,
    addTransaction
);
router.delete(
    "/:id/transactions/:txId",
    validateNumericIdParam("id"),
    validateNumericIdParam("txId"),
    deleteTransaction
);
router.delete("/:id", validateNumericIdParam("id"), remove);

module.exports = router;
