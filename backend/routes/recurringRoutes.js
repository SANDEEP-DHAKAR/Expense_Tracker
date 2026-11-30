const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const {
    validateRecurringBody,
    validateNumericIdParam,
} = require("../middleware/validateRequest");
const {
    getAll,
    create,
    edit,
    toggle,
    payNow,
    skip,
    syncDue,
    remove,
} = require("../controllers/recurringController");

router.use(authMiddleware);

router.get("/", getAll);
router.post("/", validateRecurringBody, create);
router.post("/sync", syncDue);
router.put("/:id", validateNumericIdParam("id"), validateRecurringBody, edit);
router.patch("/:id/toggle", validateNumericIdParam("id"), toggle);
router.post("/:id/pay-now", validateNumericIdParam("id"), payNow);
router.post("/:id/skip", validateNumericIdParam("id"), skip);
router.delete("/:id", validateNumericIdParam("id"), remove);

module.exports = router;
