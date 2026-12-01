const {
    fetchSplitsOverview,
    addContact,
    editContact,
    removeContact,
    addSplitBill,
    removeSplitBill,
    recordSettlement,
    removeSettlement,
    recordContactReminder,
} = require("../services/splitService");

const getAll = async (req, res) => {
    try {
        const data = await fetchSplitsOverview(req.user.id);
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

const createContact = async (req, res) => {
    try {
        const contact = await addContact(req.user.id, req.body);
        return res.status(201).json({
            success: true,
            message: "Contact added successfully",
            data: contact,
        });
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const updateContact = async (req, res) => {
    try {
        const contact = await editContact(req.params.id, req.user.id, req.body);
        return res.status(200).json({
            success: true,
            message: "Contact updated successfully",
            data: contact,
        });
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const deleteContact = async (req, res) => {
    try {
        const result = await removeContact(req.params.id, req.user.id);
        return res.status(200).json(result);
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const createBill = async (req, res) => {
    try {
        const result = await addSplitBill(req.user.id, req.body);
        return res.status(201).json({
            success: true,
            message: "Split / Udhar entry recorded successfully",
            data: result,
        });
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const deleteBill = async (req, res) => {
    try {
        const result = await removeSplitBill(req.params.id, req.user.id);
        return res.status(200).json(result);
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const createSettlement = async (req, res) => {
    try {
        const result = await recordSettlement(req.user.id, req.body);
        return res.status(201).json({
            success: true,
            message: "Settlement recorded successfully",
            data: result,
        });
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const deleteSettlement = async (req, res) => {
    try {
        const result = await removeSettlement(req.params.id, req.user.id);
        return res.status(200).json(result);
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const markReminded = async (req, res) => {
    try {
        const result = await recordContactReminder(req.params.id, req.user.id);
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
    createContact,
    updateContact,
    deleteContact,
    markReminded,
    createBill,
    deleteBill,
    createSettlement,
    deleteSettlement,
};
