const {
    fetchAccountsOverview,
    addAccount,
    seedStarterAccounts,
    editAccount,
    makeDefaultAccount,
    removeAccount,
    addTransfer,
    removeTransfer,
} = require("../services/accountService");

const getAll = async (req, res) => {
    try {
        const data = await fetchAccountsOverview(req.user.id);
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
        const account = await addAccount(req.user.id, req.body);
        return res.status(201).json({
            success: true,
            message: "Account added successfully",
            data: account,
        });
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const seedStarters = async (req, res) => {
    try {
        const data = await seedStarterAccounts(req.user.id);
        return res.status(201).json({
            success: true,
            message: "Starter accounts ready!",
            data,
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
        const account = await editAccount(req.params.id, req.user.id, req.body);
        return res.status(200).json({
            success: true,
            message: "Account updated successfully",
            data: account,
        });
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const setDefault = async (req, res) => {
    try {
        const result = await makeDefaultAccount(req.params.id, req.user.id);
        return res.status(200).json(result);
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const remove = async (req, res) => {
    try {
        const result = await removeAccount(req.params.id, req.user.id);
        return res.status(200).json(result);
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const createTransferHandler = async (req, res) => {
    try {
        const result = await addTransfer(req.user.id, req.body);
        return res.status(201).json({
            success: true,
            message: "Transfer recorded successfully",
            data: result,
        });
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const removeTransferHandler = async (req, res) => {
    try {
        const result = await removeTransfer(req.params.id, req.user.id);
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
    seedStarters,
    edit,
    setDefault,
    remove,
    createTransfer: createTransferHandler,
    removeTransfer: removeTransferHandler,
};
