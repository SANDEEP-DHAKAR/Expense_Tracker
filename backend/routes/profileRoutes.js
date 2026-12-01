const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const {
    validateProfileUpdateBody,
    validateUpiUpdateBody,
    validateChangePasswordBody,
} = require("../middleware/validateRequest");
const {
    getProfile,
    updateProfile,
    updateUpi,
    changePassword,
    revokeSessions,
    exportBackup,
} = require("../controllers/profileController");

router.use(authMiddleware);

router.get("/", getProfile);
router.put("/", validateProfileUpdateBody, updateProfile);
router.patch("/upi", validateUpiUpdateBody, updateUpi);
router.put("/password", validateChangePasswordBody, changePassword);
router.post("/sessions/revoke-all", revokeSessions);
router.get("/export-all", exportBackup);

module.exports = router;
