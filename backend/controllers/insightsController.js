const {
    computeInsightsForUser,
    getCalendarHeatmapForUser,
    getMonthlyStatementForUser,
} = require("../services/insightsService");

const getInsights = async (req, res) => {
    try {
        const month = req.query.month || new Date().toISOString().slice(0, 7);
        const data = await computeInsightsForUser(req.user.id, month);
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

const getCalendarHeatmap = async (req, res) => {
    try {
        const month = req.query.month || new Date().toISOString().slice(0, 7);
        const data = await getCalendarHeatmapForUser(req.user.id, month);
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

const getMonthlyStatement = async (req, res) => {
    try {
        const month = req.query.month || new Date().toISOString().slice(0, 7);
        const data = await getMonthlyStatementForUser(req.user.id, month);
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

module.exports = {
    getInsights,
    getCalendarHeatmap,
    getMonthlyStatement,
};
