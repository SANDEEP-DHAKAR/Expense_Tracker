const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const {
    validateAccountBody,
    validateTransferBody,
    validateNumericIdParam,
} = require("../middleware/validateRequest");
const {
    getAll,
    create,
    seedStarters,
    edit,
    setDefault,
    remove,
    createTransfer,
    removeTransfer,
} = require("../controllers/accountController");

router.use(authMiddleware);

router.get("/", getAll);
router.post("/", validateAccountBody, create);
router.post("/starter", seedStarters);
router.post("/transfers", validateTransferBody, createTransfer);
router.delete("/transfers/:id", validateNumericIdParam("id"), removeTransfer);
router.put("/:id", validateNumericIdParam("id"), validateAccountBody, edit);
router.patch("/:id/default", validateNumericIdParam("id"), setDefault);
router.delete("/:id", validateNumericIdParam("id"), remove);

module.exports = router;
