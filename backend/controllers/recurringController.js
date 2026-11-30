const {
    processDueRecurringExpenses,
    fetchRecurringDashboard,
    addRecurringRule,
    editRecurringRule,
    toggleRecurringRule,
    payRecurringNow,
    skipRecurringCycle,
    removeRecurringRule,
} = require("../services/recurringService");

const getAll = async (req, res) => {
    try {
        const data = await fetchRecurringDashboard(req.user.id);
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

const create = async (req, res) => {
    try {
        const item = await addRecurringRule(req.user.id, req.body);
        return res.status(201).json({
            success: true,
            message: "Recurring expense created successfully",
            data: item,
        });
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const edit = async (req, res) => {
    try {
        const item = await editRecurringRule(req.params.id, req.user.id, req.body);
        return res.status(200).json({
            success: true,
            message: "Recurring expense updated successfully",
            data: item,
        });
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const toggle = async (req, res) => {
    try {
        const item = await toggleRecurringRule(req.params.id, req.user.id);
        return res.status(200).json({
            success: true,
            message: item.is_active ? "Recurring rule resumed" : "Recurring rule paused",
            data: item,
        });
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const payNow = async (req, res) => {
    try {
        const item = await payRecurringNow(req.params.id, req.user.id);
        return res.status(200).json({
            success: true,
            message: "Expense logged and schedule advanced",
            data: item,
        });
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const skip = async (req, res) => {
    try {
        const item = await skipRecurringCycle(req.params.id, req.user.id);
        return res.status(200).json({
            success: true,
            message: "Current cycle skipped",
            data: item,
        });
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const syncDue = async (req, res) => {
    try {
        const result = await processDueRecurringExpenses(req.user.id);
        return res.status(200).json({
            success: true,
            message:
                result.loggedCount > 0
                    ? `${result.loggedCount} due recurring expense(s) logged`
                    : "All recurring schedules are up to date",
            data: result,
        });
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const remove = async (req, res) => {
    try {
        const result = await removeRecurringRule(req.params.id, req.user.id);
        return res.status(200).json(result);
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

module.exports = {
    getAll,
    create,
    edit,
    toggle,
    payNow,
    skip,
    syncDue,
    remove,
};
