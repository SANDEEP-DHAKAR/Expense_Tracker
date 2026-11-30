require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");

const db = require("./config/db");
const { apiLimiter } = require("./middleware/rateLimiters");
const errorMiddleware = require("./middleware/errorMiddleware");

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", Number(process.env.TRUST_PROXY || 1));

const defaultOrigins = [
  "https://expense-tracker-frontend-sx16.onrender.com",
  "https://expense-tracker-admin.onrender.com",
  "http://localhost:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
];

const allowedOrigins = (process.env.CORS_ORIGINS || defaultOrigins.join(","))
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("CORS not allowed: " + origin));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    allowedHeaders: ["Content-Type", "Authorization", "Accept"],
  })
);

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "4mb" }));
app.use(express.urlencoded({ extended: true, limit: "4mb" }));

app.get("/", (req, res) => {
  res.send("Expense Tracker API is running");
});

app.get("/api", (req, res) => {
  res.json({
    success: true,
    message: "Expense Tracker API is running",
    endpoints: {
      health: "/health",
      testDb: "/test-db",
      auth: "/api/auth",
      expenses: "/api/expenses",
      incomes: "/api/incomes",
      recurring: "/api/recurring",
      accounts: "/api/accounts",
      goals: "/api/goals",
      insights: "/api/insights",
      profile: "/api/profile",
      splits: "/api/splits",
      dashboard: "/api/dashboard",
    },
  });
});

app.get("/health", (req, res) => {
  res.json({
    success: true,
    status: "ok",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

app.get("/test-db", async (req, res) => {
  try {
    const [rows] = await db.query("SELECT 1");
    res.json({ success: true, message: "DB connected", rows });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.use("/api/auth", apiLimiter, require("./routes/authRoutes"));
app.use("/api/protected", require("./routes/protectedRoutes"));
app.use("/api/expenses", require("./routes/expenseRoutes"));
app.use("/api/incomes", require("./routes/incomeRoutes"));
app.use("/api/recurring", require("./routes/recurringRoutes"));
app.use("/api/accounts", require("./routes/accountRoutes"));
app.use("/api/goals", require("./routes/goalRoutes"));
app.use("/api/insights", require("./routes/insightsRoutes"));
app.use("/api/profile", require("./routes/profileRoutes"));
app.use("/api/splits", require("./routes/splitRoutes"));
app.use("/api/categories", require("./routes/categoryRoutes"));
app.use("/api/dashboard", require("./routes/dashboardRoutes"));
app.use("/api/budgets", require("./routes/budgetRoutes"));
app.use("/api/notifications", require("./routes/notificationRoutes"));
app.use("/api/admin", require("./routes/adminRoutes"));

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

app.use(errorMiddleware);

module.exports = app;
