const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const {
    validateSplitContactBody,
    validateSplitBillBody,
    validateSplitSettlementBody,
    validateNumericIdParam,
} = require("../middleware/validateRequest");
const {
    getAll,
    createContact,
    updateContact,
    deleteContact,
    markReminded,
    createBill,
    deleteBill,
    createSettlement,
    deleteSettlement,
} = require("../controllers/splitController");

router.use(authMiddleware);

router.get("/", getAll);
router.post("/contacts", validateSplitContactBody, createContact);
router.put("/contacts/:id", validateNumericIdParam("id"), validateSplitContactBody, updateContact);
router.delete("/contacts/:id", validateNumericIdParam("id"), deleteContact);
router.post("/contacts/:id/reminded", validateNumericIdParam("id"), markReminded);
router.post("/bills", validateSplitBillBody, createBill);
router.delete("/bills/:id", validateNumericIdParam("id"), deleteBill);
router.post("/settlements", validateSplitSettlementBody, createSettlement);
router.delete("/settlements/:id", validateNumericIdParam("id"), deleteSettlement);

module.exports = router;
