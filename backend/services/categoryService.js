const db = require('../config/db');
const {
    insertCategory,
    getCategories,
    updateCategory,
    deleteCategory,
    insertDefaultCategories
} = require('../models/categoryModel');

// 🥇 CREATE CATEGORY
const createCategoryService = async (userId, data) => {
    const cleanName = String(data?.name || '').trim();

    if (!cleanName) {
        const error = new Error('Category name required');
        error.status = 400;
        throw error;
    }

    const [existing] = await db.query(
        `SELECT id FROM categories WHERE (user_id = ? OR user_id IS NULL) AND LOWER(TRIM(name)) = LOWER(?) LIMIT 1`,
        [userId, cleanName]
    );
    if (existing.length > 0) {
        const error = new Error('Category already exists');
        error.status = 409;
        throw error;
    }

    const result = await insertCategory(userId, cleanName);

    return {
        success: true,
        message: 'Category created successfully',
        id: result.insertId
    };
};

// 🔥 DEFAULT CATEGORIES AUTO INSERT
const createDefaultCategories = async (userId) => {
    let defaultCategories = ['Food', 'Travel', 'Shopping', 'Bills'];
    try {
        const [globalRows] = await db.query(
            `SELECT name FROM categories WHERE user_id IS NULL ORDER BY id ASC`
        );
        if (globalRows.length > 0) {
            defaultCategories = [...new Set(globalRows.map((r) => r.name).filter(Boolean))];
        }
    } catch {
        // Fallback to built-in defaults if global lookup fails
    }
    await insertDefaultCategories(userId, defaultCategories);
};

// 🥈 GET ALL CATEGORIES (USER WISE)
const getCategoriesService = async (userId) => {
    const rows = await getCategories(userId);
    return {
        success: true,
        count: rows.length,
        data: rows
    };
};

// 🥉 DELETE CATEGORY
const deleteCategoryService = async (id, userId) => {
    if (!id) {
        const error = new Error('Category ID required');
        error.status = 400;
        throw error;
    }

    const result = await deleteCategory(id, userId);
    if (result.affectedRows === 0) {
        const error = new Error('Category not found or unauthorized');
        error.status = 404;
        throw error;
    }

    return {
        success: true,
        message: 'Category deleted successfully'
    };
};

// ✏️ UPDATE CATEGORY
const updateCategoryService = async (id, userId, data) => {
    const cleanName = String(data?.name || '').trim();

    if (!id) {
        const error = new Error('Category ID required');
        error.status = 400;
        throw error;
    }

    if (!cleanName) {
        const error = new Error('Category name required');
        error.status = 400;
        throw error;
    }

    const [duplicate] = await db.query(
        `SELECT id FROM categories WHERE (user_id = ? OR user_id IS NULL) AND LOWER(TRIM(name)) = LOWER(?) AND id <> ? LIMIT 1`,
        [userId, cleanName, id]
    );
    if (duplicate.length > 0) {
        const error = new Error('Category already exists');
        error.status = 409;
        throw error;
    }

    const result = await updateCategory(id, userId, cleanName);
    if (result.affectedRows === 0) {
        const error = new Error('Category not found or unauthorized');
        error.status = 404;
        throw error;
    }

    return {
        success: true,
        message: 'Category updated successfully'
    };
};

module.exports = {
    createCategoryService,
    getCategoriesService,
    deleteCategoryService,
    updateCategoryService,
    createDefaultCategories
};