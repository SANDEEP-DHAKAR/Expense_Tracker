const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");
const {
  getDashboard,
  getUsers,
  getUserDetails,
  getAllExpenses,
  updateUserStatus,
  getGlobalCategories,
  createGlobalCategory,
  updateGlobalCategory,
  deleteGlobalCategory,
  getBroadcasts,
  sendBroadcast,
} = require("../controllers/adminController");
const {
  validateNumericIdParam,
  validateCategoryBody,
  validateUserStatusBody,
  validateAdminBroadcastBody,
} = require("../middleware/validateRequest");

router.use(authMiddleware, adminMiddleware);

router.get("/dashboard", getDashboard);
router.get("/users", getUsers);
router.get("/users/:id", validateNumericIdParam("id"), getUserDetails);
router.patch(
  "/users/:id/status",
  validateNumericIdParam("id"),
  validateUserStatusBody,
  updateUserStatus
);
router.get("/expenses", getAllExpenses);

router.get("/categories", getGlobalCategories);
router.post("/categories", validateCategoryBody, createGlobalCategory);
router.put(
  "/categories/:id",
  validateNumericIdParam("id"),
  validateCategoryBody,
  updateGlobalCategory
);
router.delete(
  "/categories/:id",
  validateNumericIdParam("id"),
  deleteGlobalCategory
);

router.get("/broadcasts", getBroadcasts);
router.post("/broadcasts", validateAdminBroadcastBody, sendBroadcast);

module.exports = router;