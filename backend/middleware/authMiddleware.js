const jwt = require("jsonwebtoken");
const db = require("../config/db");

const authMiddleware = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader) {
            return res.status(401).json({
                success: false,
                message: "Authorization header missing",
            });
        }

        if (!authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Invalid token format",
            });
        }

        const token = authHeader.split(" ")[1];

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Token missing",
            });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        await db.ensureFeatureTables?.();
        const [rows] = await db.query(
            `SELECT id, role, COALESCE(is_suspended, 0) AS is_suspended
             FROM users
             WHERE id = ?
             LIMIT 1`,
            [decoded.id]
        );

        if (!rows.length) {
            return res.status(401).json({
                success: false,
                message: "User account no longer exists",
            });
        }

        if (Number(rows[0].is_suspended) === 1) {
            return res.status(403).json({
                success: false,
                code: "ACCOUNT_SUSPENDED",
                message: "Your account has been suspended by an administrator.",
            });
        }

        req.user = {
            ...decoded,
            role: rows[0].role || decoded.role,
        };

        next();

    } catch (error) {

        // ❌ Token expired (no spam logs)
        if (error.name === "TokenExpiredError") {
            return res.status(401).json({
                success: false,
                message: "Token expired",
            });
        }

        // ❌ Invalid token
        if (error.name === "JsonWebTokenError") {
            console.log("Auth Error:", error.message);

            return res.status(401).json({
                success: false,
                message: "Invalid token",
            });
        }

        // ❌ Unknown error
        console.log("Auth Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Server error",
        });
    }
};

module.exports = authMiddleware;