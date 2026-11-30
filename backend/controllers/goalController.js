const {
    fetchGoalsOverview,
    addGoal,
    editGoal,
    recordGoalTransaction,
    removeGoalTransaction,
    removeGoal,
} = require("../services/goalService");

const getAll = async (req, res) => {
    try {
        const data = await fetchGoalsOverview(req.user.id);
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
        const goal = await addGoal(req.user.id, req.body);
        return res.status(201).json({
            success: true,
            message: "Savings goal created successfully",
            data: goal,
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
        const goal = await editGoal(req.params.id, req.user.id, req.body);
        return res.status(200).json({
            success: true,
            message: "Savings goal updated successfully",
            data: goal,
        });
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const addTransaction = async (req, res) => {
    try {
        const goal = await recordGoalTransaction(req.params.id, req.user.id, req.body);
        return res.status(201).json({
            success: true,
            message:
                req.body.type === "withdraw"
                    ? "Withdrawal recorded"
                    : "Contribution added to goal!",
            data: goal,
        });
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const deleteTransaction = async (req, res) => {
    try {
        const goal = await removeGoalTransaction(
            req.params.id,
            req.params.txId,
            req.user.id
        );
        return res.status(200).json({
            success: true,
            message: "Goal transaction removed",
            data: goal,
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
        const result = await removeGoal(req.params.id, req.user.id);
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
    addTransaction,
    deleteTransaction,
    remove,
};
