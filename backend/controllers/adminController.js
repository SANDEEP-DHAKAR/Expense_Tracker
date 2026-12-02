const db = require("../config/db");
const { revokeAllUserRefreshTokens } = require("../models/tokenModel");

exports.getDashboard = async (req, res) => {
  try {
    await db.ensureFeatureTables?.();

    // 1. Total users & suspended count
    const [users] = await db.query(
      `SELECT
        COUNT(*) AS totalUsers,
        SUM(CASE WHEN COALESCE(is_suspended, 0) = 1 THEN 1 ELSE 0 END) AS suspendedUsers
       FROM users`
    );

    // 2. Total expenses
    const [expenses] = await db.query(
      "SELECT COALESCE(SUM(amount),0) AS totalExpenses, COUNT(*) AS totalExpenseCount FROM expenses"
    );

    // 3. Total & global categories
    const [categories] = await db.query(
      `SELECT
        COUNT(*) AS totalCategories,
        SUM(CASE WHEN user_id IS NULL THEN 1 ELSE 0 END) AS globalCategories
       FROM categories`
    );

    // 4. Broadcast count
    const [broadcastStats] = await db.query(
      "SELECT COUNT(*) AS totalBroadcasts FROM admin_broadcasts"
    );

    // 5. Recent 6-month spend trend
    const [monthlyTrend] = await db.query(
      `SELECT
        DATE_FORMAT(expense_date, '%Y-%m') AS month,
        COALESCE(SUM(amount), 0) AS total,
        COUNT(*) AS count
       FROM expenses
       WHERE expense_date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
       GROUP BY DATE_FORMAT(expense_date, '%Y-%m')
       ORDER BY month ASC`
    );

    // 6. Recent expenses
    const [recentExpenses] = await db.query(
      `SELECT e.id, e.amount, e.note, e.created_at, u.name AS user_name
       FROM expenses e
       JOIN users u ON e.user_id = u.id
       ORDER BY e.created_at DESC
       LIMIT 5`
    );

    res.json({
      success: true,
      data: {
        totalUsers: Number(users[0]?.totalUsers || 0),
        suspendedUsers: Number(users[0]?.suspendedUsers || 0),
        totalExpenses: Number(expenses[0]?.totalExpenses || 0),
        totalExpenseCount: Number(expenses[0]?.totalExpenseCount || 0),
        totalCategories: Number(categories[0]?.totalCategories || 0),
        globalCategories: Number(categories[0]?.globalCategories || 0),
        totalBroadcasts: Number(broadcastStats[0]?.totalBroadcasts || 0),
        monthlyTrend,
        recentExpenses,
      },
    });
  } catch (err) {
    console.error("Admin dashboard error:", err.message);
    res.status(500).json({ success: false, message: "Dashboard error" });
  }
};

exports.getUsers = async (req, res) => {
  try {
    await db.ensureFeatureTables?.();

    const [rows] = await db.query(
      `SELECT 
        u.id,
        u.name,
        u.email,
        u.role,
        COALESCE(u.is_suspended, 0) AS is_suspended,
        u.created_at,
        COALESCE(ex.expensesCount, 0) AS expensesCount,
        COALESCE(ex.totalSpent, 0) AS totalSpent,
        COALESCE(cat.categoriesCount, 0) AS categoriesCount
      FROM users u
      LEFT JOIN (
        SELECT user_id, COUNT(*) AS expensesCount, COALESCE(SUM(amount), 0) AS totalSpent
        FROM expenses
        GROUP BY user_id
      ) ex ON ex.user_id = u.id
      LEFT JOIN (
        SELECT user_id, COUNT(*) AS categoriesCount
        FROM categories
        GROUP BY user_id
      ) cat ON cat.user_id = u.id
      ORDER BY u.created_at DESC`
    );

    res.json({
      success: true,
      count: rows.length,
      data: rows,
    });
  } catch (err) {
    console.error("Admin users list error:", err.message);
    res.status(500).json({ success: false, message: "Users fetch failed" });
  }
};

exports.getUserDetails = async (req, res) => {
  try {
    await db.ensureFeatureTables?.();

    const userId = Number(req.params.id);
    if (!userId || Number.isNaN(userId)) {
      return res.status(400).json({
        success: false,
        message: "Valid user id is required",
      });
    }

    const [userRows] = await db.query(
      `SELECT id, name, email, role, COALESCE(is_suspended, 0) AS is_suspended, created_at
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [userId]
    );

    if (!userRows.length) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const [budgetRows] = await db.query(
      `SELECT month, monthly_limit, created_at
       FROM budgets
       WHERE user_id = ?
       ORDER BY month DESC
       LIMIT 12`,
      [userId]
    );

    const [categoryRows] = await db.query(
      `SELECT id, name, created_at
       FROM categories
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [userId]
    );

    const [expenseRows] = await db.query(
      `SELECT e.id, e.amount, e.note, e.expense_date, e.created_at, c.name AS category_name
       FROM expenses e
       LEFT JOIN categories c ON c.id = e.category_id
       WHERE e.user_id = ?
       ORDER BY e.created_at DESC
       LIMIT 100`,
      [userId]
    );

    res.json({
      success: true,
      data: {
        user: userRows[0],
        budgets: budgetRows,
        categories: categoryRows,
        recentExpenses: expenseRows,
      },
    });
  } catch (err) {
    console.error("Admin user detail error:", err.message);
    res.status(500).json({ success: false, message: "User detail fetch failed" });
  }
};

exports.getAllExpenses = async (req, res) => {
  try {
    await db.ensureFeatureTables?.();
    const [rows] = await db.query(
      `SELECT
        e.id,
        e.user_id,
        u.name AS user_name,
        u.email AS user_email,
        e.amount,
        e.note,
        e.expense_date,
        e.created_at,
        c.name AS category_name
      FROM expenses e
      JOIN users u ON u.id = e.user_id
      LEFT JOIN categories c ON c.id = e.category_id
      ORDER BY e.created_at DESC
      LIMIT 500`
    );

    res.json({
      success: true,
      count: rows.length,
      data: rows,
    });
  } catch (err) {
    console.error("Admin all expenses error:", err.message);
    res.status(500).json({ success: false, message: "Expenses fetch failed" });
  }
};

exports.updateUserStatus = async (req, res) => {
  try {
    await db.ensureFeatureTables?.();

    const targetUserId = Number(req.params.id);
    const { isSuspended } = req.body;

    if (Number(req.user.id) === targetUserId) {
      return res.status(400).json({
        success: false,
        message: "You cannot suspend or alter your own admin status",
      });
    }

    const [userRows] = await db.query(
      `SELECT id, name, email, role, COALESCE(is_suspended, 0) AS is_suspended
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [targetUserId]
    );

    if (!userRows.length) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const target = userRows[0];
    if (target.role === "admin") {
      return res.status(400).json({
        success: false,
        message: "Cannot suspend an administrator account",
      });
    }

    const nextFlag = isSuspended ? 1 : 0;
    await db.query(`UPDATE users SET is_suspended = ? WHERE id = ?`, [
      nextFlag,
      targetUserId,
    ]);

    if (nextFlag === 1) {
      await revokeAllUserRefreshTokens(targetUserId).catch(() => null);
    } else {
      await db
        .query(
          `INSERT INTO notifications (user_id, type, message) VALUES (?, ?, ?)`,
          [
            targetUserId,
            "info",
            "Your account access has been restored by an administrator.",
          ]
        )
        .catch(() => null);
    }

    return res.json({
      success: true,
      message: isSuspended
        ? `${target.name} has been suspended`
        : `${target.name} has been activated`,
      data: {
        id: targetUserId,
        is_suspended: nextFlag,
      },
    });
  } catch (err) {
    console.error("Admin update user status error:", err.message);
    return res
      .status(500)
      .json({ success: false, message: "Failed to update user status" });
  }
};

exports.getGlobalCategories = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT
        c.id,
        c.name,
        c.created_at,
        COUNT(e.id) AS expense_count,
        COALESCE(SUM(e.amount), 0) AS total_spent
       FROM categories c
       LEFT JOIN expenses e ON e.category_id = c.id
       WHERE c.user_id IS NULL
       GROUP BY c.id, c.name, c.created_at
       ORDER BY c.name ASC`
    );

    const [customTrends] = await db.query(
      `SELECT
        c.name,
        COUNT(DISTINCT c.user_id) AS user_count
       FROM categories c
       WHERE c.user_id IS NOT NULL
       GROUP BY c.name
       ORDER BY user_count DESC, c.name ASC
       LIMIT 10`
    );

    return res.json({
      success: true,
      count: rows.length,
      data: rows,
      customTrends,
    });
  } catch (err) {
    console.error("Admin get global categories error:", err.message);
    return res
      .status(500)
      .json({ success: false, message: "Failed to load global categories" });
  }
};

exports.createGlobalCategory = async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();

    const [existing] = await db.query(
      `SELECT id FROM categories WHERE user_id IS NULL AND LOWER(name) = LOWER(?) LIMIT 1`,
      [name]
    );
    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: "A global category with this name already exists",
      });
    }

    const [result] = await db.query(
      `INSERT INTO categories (user_id, name) VALUES (NULL, ?)`,
      [name]
    );

    return res.status(201).json({
      success: true,
      message: "Global category added",
      data: {
        id: result.insertId,
        name,
        expense_count: 0,
        total_spent: 0,
      },
    });
  } catch (err) {
    console.error("Admin create global category error:", err.message);
    return res
      .status(500)
      .json({ success: false, message: "Failed to create global category" });
  }
};

exports.updateGlobalCategory = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const name = String(req.body.name || "").trim();

    const [existing] = await db.query(
      `SELECT id FROM categories WHERE id = ? AND user_id IS NULL LIMIT 1`,
      [id]
    );
    if (!existing.length) {
      return res.status(404).json({
        success: false,
        message: "Global category not found",
      });
    }

    const [duplicate] = await db.query(
      `SELECT id FROM categories WHERE user_id IS NULL AND LOWER(name) = LOWER(?) AND id != ? LIMIT 1`,
      [name, id]
    );
    if (duplicate.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Another global category already has this name",
      });
    }

    await db.query(
      `UPDATE categories SET name = ? WHERE id = ? AND user_id IS NULL`,
      [name, id]
    );

    return res.json({
      success: true,
      message: "Global category updated",
      data: { id, name },
    });
  } catch (err) {
    console.error("Admin update global category error:", err.message);
    return res
      .status(500)
      .json({ success: false, message: "Failed to update global category" });
  }
};

exports.deleteGlobalCategory = async (req, res) => {
  try {
    const id = Number(req.params.id);

    const [result] = await db.query(
      `DELETE FROM categories WHERE id = ? AND user_id IS NULL`,
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Global category not found",
      });
    }

    return res.json({
      success: true,
      message: "Global category deleted",
    });
  } catch (err) {
    console.error("Admin delete global category error:", err.message);
    return res
      .status(500)
      .json({ success: false, message: "Failed to delete global category" });
  }
};

exports.getBroadcasts = async (req, res) => {
  try {
    await db.ensureFeatureTables?.();

    const [rows] = await db.query(
      `SELECT
        b.id,
        b.type,
        b.title,
        b.message,
        b.recipient_count,
        b.created_at,
        u.name AS admin_name
       FROM admin_broadcasts b
       LEFT JOIN users u ON u.id = b.admin_id
       ORDER BY b.created_at DESC
       LIMIT 50`
    );

    const [activeUsers] = await db.query(
      `SELECT COUNT(*) AS activeRecipientCount
       FROM users
       WHERE COALESCE(is_suspended, 0) = 0`
    );

    return res.json({
      success: true,
      count: rows.length,
      activeRecipientCount: Number(activeUsers[0]?.activeRecipientCount || 0),
      data: rows,
    });
  } catch (err) {
    console.error("Admin get broadcasts error:", err.message);
    return res
      .status(500)
      .json({ success: false, message: "Failed to load broadcasts" });
  }
};

exports.sendBroadcast = async (req, res) => {
  try {
    await db.ensureFeatureTables?.();

    const title = String(req.body.title || "").trim();
    const message = String(req.body.message || "").trim();
    const type = String(req.body.type || "announcement").toLowerCase();

    const [recipients] = await db.query(
      `SELECT id FROM users WHERE COALESCE(is_suspended, 0) = 0`
    );

    const formattedMessage = `[${title}] ${message}`;
    const chunkSize = 500;

    for (let i = 0; i < recipients.length; i += chunkSize) {
      const chunk = recipients.slice(i, i + chunkSize);
      const values = chunk.map((u) => [u.id, type, formattedMessage]);
      await db.query(
        `INSERT INTO notifications (user_id, type, message) VALUES ?`,
        [values]
      );
    }

    const recipientCount = recipients.length;
    const [insertRes] = await db.query(
      `INSERT INTO admin_broadcasts (admin_id, type, title, message, recipient_count)
       VALUES (?, ?, ?, ?, ?)`,
      [req.user.id, type, title, message, recipientCount]
    );

    return res.status(201).json({
      success: true,
      message: `Broadcast delivered to ${recipientCount} active user(s)`,
      data: {
        id: insertRes.insertId,
        type,
        title,
        message,
        recipient_count: recipientCount,
        created_at: new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error("Admin send broadcast error:", err.message);
    return res
      .status(500)
      .json({ success: false, message: "Failed to send broadcast" });
  }
};