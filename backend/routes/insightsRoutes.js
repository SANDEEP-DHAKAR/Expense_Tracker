const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const {
    getInsights,
    getCalendarHeatmap,
    getMonthlyStatement,
} = require("../controllers/insightsController");

router.use(authMiddleware);

router.get("/", getInsights);
router.get("/calendar", getCalendarHeatmap);
router.get("/statement", getMonthlyStatement);

module.exports = router;
