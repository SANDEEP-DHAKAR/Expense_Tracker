const {
    fetchProfile,
    updateProfileAndPreferences,
    updateUpiIdOnly,
    changeUserPassword,
    revokeAllSessions,
    exportFullUserBackup,
} = require("../services/profileService");

const getProfile = async (req, res) => {
    try {
        const data = await fetchProfile(req.user.id);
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

const updateProfile = async (req, res) => {
    try {
        const data = await updateProfileAndPreferences(req.user.id, req.body);
        return res.status(200).json({
            success: true,
            message: "Profile & preferences updated successfully",
            data,
        });
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const updateUpi = async (req, res) => {
    try {
        const data = await updateUpiIdOnly(req.user.id, req.body?.upiId);
        return res.status(200).json({
            success: true,
            message: "UPI ID saved successfully",
            data,
        });
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const changePassword = async (req, res) => {
    try {
        const result = await changeUserPassword(req.user.id, req.body);
        return res.status(200).json(result);
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const revokeSessions = async (req, res) => {
    try {
        const result = await revokeAllSessions(req.user.id);
        return res.status(200).json(result);
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const exportBackup = async (req, res) => {
    try {
        const backup = await exportFullUserBackup(req.user.id);
        res.setHeader("Content-Type", "application/json");
        res.setHeader(
            "Content-Disposition",
            `attachment; filename="expense-tracker-backup-${new Date().toISOString().slice(0, 10)}.json"`
        );
        return res.send(JSON.stringify(backup, null, 2));
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

module.exports = {
    getProfile,
    updateProfile,
    updateUpi,
    changePassword,
    revokeSessions,
    exportBackup,
};
