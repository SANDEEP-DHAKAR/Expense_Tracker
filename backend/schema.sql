-- ==============================================================================
-- DATABASE SCHEMA: Expense Tracker Platform
-- Database Engine: MySQL 8.0+
-- Character Set: utf8mb4 / utf8mb4_0900_ai_ci
-- Created for: Complete Platform Ledger, Governance & Auth System
-- ==============================================================================

-- 1. DATABASE CREATION (Optional for fresh instances; TiDB Serverless uses current connected DB, e.g. `test`)
-- CREATE DATABASE IF NOT EXISTS `expense_tracker` CHARACTER SET utf8mb4;
-- USE `expense_tracker`;

-- Disable foreign key checks during schema creation / migration
SET FOREIGN_KEY_CHECKS = 0;

-- ==============================================================================
-- 2. TABLE: users
-- Core identity table storing user credentials, role hierarchy (user, admin),
-- and profile timestamps.
-- ==============================================================================
DROP TABLE IF EXISTS `users`;
CREATE TABLE `users` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL COMMENT 'Full name of user / admin',
    `email` VARCHAR(150) NOT NULL COMMENT 'Unique user email address',
    `password` VARCHAR(255) NOT NULL COMMENT 'Bcrypt-hashed password string',
    `role` VARCHAR(20) DEFAULT 'user' COMMENT 'Role hierarchy: user or admin',
    `is_suspended` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Suspension lock: 0 = active, 1 = suspended',
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Registration timestamp',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_users_email` (`email`),
    KEY `idx_users_is_suspended` (`is_suspended`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
COMMENT='User master authentication & role management table';

-- ==============================================================================
-- 3. TABLE: categories
-- Multi-tier categories. `user_id` is NULL for platform default templates,
-- or linked to a specific user for custom user-created categories.
-- ==============================================================================
DROP TABLE IF EXISTS `categories`;
CREATE TABLE `categories` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `user_id` INT DEFAULT NULL COMMENT 'Owner user ID (NULL for global default categories)',
    `name` VARCHAR(100) NOT NULL COMMENT 'Category title (Food, Travel, Bills, etc.)',
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Category creation timestamp',
    PRIMARY KEY (`id`),
    KEY `idx_categories_user_id` (`user_id`),
    CONSTRAINT `fk_categories_user` FOREIGN KEY (`user_id`)
        REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
COMMENT='Expense categorisation system (standard + user custom)';

-- ==============================================================================
-- 4. TABLE: expenses
-- Core transactional financial ledger recording daily expenses, amounts,
-- notes, and categorisation links.
-- ==============================================================================
DROP TABLE IF EXISTS `expenses`;
CREATE TABLE `expenses` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `user_id` INT DEFAULT NULL COMMENT 'User who incurred the expense',
    `category_id` INT DEFAULT NULL COMMENT 'Associated category ID',
    `account_id` INT DEFAULT NULL COMMENT 'Payment account / wallet ID',
    `amount` DECIMAL(10,2) NOT NULL COMMENT 'Transaction amount in INR/currency',
    `description` TEXT COMMENT 'Detailed expense description or payee',
    `note` VARCHAR(255) DEFAULT NULL COMMENT 'Short memo or quick note',
    `expense_date` DATE NOT NULL COMMENT 'Date the transaction took place',
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Record timestamp',
    PRIMARY KEY (`id`),
    KEY `idx_expenses_user_id` (`user_id`),
    KEY `idx_expenses_category_id` (`category_id`),
    KEY `idx_expenses_date` (`expense_date`),
    CONSTRAINT `fk_expenses_user` FOREIGN KEY (`user_id`)
        REFERENCES `users` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_expenses_category` FOREIGN KEY (`category_id`)
        REFERENCES `categories` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
COMMENT='Financial expense transaction ledger';

-- ==============================================================================
-- 5. TABLE: budgets
-- Monthly budget thresholds per user and per month (YYYY-MM).
-- Enforces UNIQUE(user_id, month) to prevent duplicate budgets in the same month.
-- ==============================================================================
DROP TABLE IF EXISTS `budgets`;
CREATE TABLE `budgets` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `user_id` INT NOT NULL COMMENT 'User ID owning the budget limit',
    `monthly_limit` DECIMAL(10,2) NOT NULL COMMENT 'Max expenditure ceiling for the month',
    `month` VARCHAR(7) NOT NULL COMMENT 'Target month in YYYY-MM format (e.g. 2026-10)',
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Budget set timestamp',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_budgets_user_month` (`user_id`, `month`),
    CONSTRAINT `fk_budgets_user` FOREIGN KEY (`user_id`)
        REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
COMMENT='Monthly expenditure limits and budget guard settings';

-- ==============================================================================
-- 6. TABLE: notifications
-- Real-time alert notifications for budget overspend warnings, system alerts,
-- and transactional updates.
-- ==============================================================================
DROP TABLE IF EXISTS `notifications`;
CREATE TABLE `notifications` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `user_id` INT NOT NULL COMMENT 'Target recipient user ID',
    `type` VARCHAR(50) DEFAULT NULL COMMENT 'Alert category: Budget Alert, System, etc.',
    `message` TEXT COMMENT 'Notification body text',
    `is_read` TINYINT(1) DEFAULT 0 COMMENT 'Read flag: 0 = unread, 1 = read',
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Timestamp sent',
    PRIMARY KEY (`id`),
    KEY `idx_notifications_user_id` (`user_id`),
    CONSTRAINT `fk_notifications_user` FOREIGN KEY (`user_id`)
        REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
COMMENT='User alerts and budget threshold notification ledger';

-- ==============================================================================
-- 7. TABLE: refresh_tokens
-- Persistent JWT session store supporting 90-day multi-device sessions,
-- single-use rotation, and instant revocation upon logout or password change.
-- ==============================================================================
DROP TABLE IF EXISTS `refresh_tokens`;
CREATE TABLE `refresh_tokens` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `user_id` INT NOT NULL COMMENT 'Session owner user ID',
    `token` TEXT NOT NULL COMMENT 'Cryptographic refresh token string',
    `expires_at` TIMESTAMP NOT NULL COMMENT 'Token expiration timestamp (90 days)',
    `revoked` TINYINT(1) DEFAULT 0 COMMENT 'Revocation flag: 0 = active, 1 = revoked',
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Session issued at',
    PRIMARY KEY (`id`),
    KEY `idx_refresh_tokens_user_id` (`user_id`),
    CONSTRAINT `fk_refresh_tokens_user` FOREIGN KEY (`user_id`)
        REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
COMMENT='Multi-device JWT refresh token session persistence store';

-- ==============================================================================
-- 8. TABLE: password_reset_tokens
-- Cryptographically random 1-hour password reset tokens sent via Gmail SMTP.
-- Single-use enforcement via `used` flag.
-- ==============================================================================
DROP TABLE IF EXISTS `password_reset_tokens`;
CREATE TABLE `password_reset_tokens` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `user_id` INT NOT NULL COMMENT 'User requesting password reset',
    `token` VARCHAR(255) NOT NULL COMMENT 'Secure hex reset token string',
    `expires_at` DATETIME NOT NULL COMMENT 'Token validity ceiling (1 hour from issue)',
    `used` TINYINT(1) DEFAULT 0 COMMENT 'Consumed flag: 0 = active, 1 = already used',
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Token dispatch timestamp',
    PRIMARY KEY (`id`),
    KEY `idx_reset_tokens_token` (`token`),
    KEY `idx_reset_tokens_user_id` (`user_id`),
    CONSTRAINT `fk_password_reset_user` FOREIGN KEY (`user_id`)
        REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
COMMENT='Temporary 1-hour password recovery tokens';

-- ==============================================================================
-- 8b. TABLE: incomes
-- User income / cash inflow ledger (Salary, Freelance, Business, Investments, etc.)
-- ==============================================================================
DROP TABLE IF EXISTS `incomes`;
CREATE TABLE `incomes` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `user_id` INT NOT NULL COMMENT 'User who received the income',
    `account_id` INT DEFAULT NULL COMMENT 'Account / wallet credited',
    `source` VARCHAR(100) NOT NULL COMMENT 'Income source/type (Salary, Freelance, Business, Investment, Bonus, Other)',
    `amount` DECIMAL(10,2) NOT NULL COMMENT 'Income amount in INR/currency',
    `note` VARCHAR(255) DEFAULT NULL COMMENT 'Short memo or description',
    `income_date` DATE NOT NULL COMMENT 'Date the income was received',
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Record timestamp',
    PRIMARY KEY (`id`),
    KEY `idx_incomes_user_id` (`user_id`),
    KEY `idx_incomes_date` (`income_date`),
    CONSTRAINT `fk_incomes_user` FOREIGN KEY (`user_id`)
        REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
COMMENT='User income and cash inflow ledger';

-- ==============================================================================
-- 8c. TABLE: category_budgets
-- Per-category monthly budget thresholds per user and per month (YYYY-MM).
-- ==============================================================================
DROP TABLE IF EXISTS `category_budgets`;
CREATE TABLE `category_budgets` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `user_id` INT NOT NULL COMMENT 'User ID owning the category budget',
    `category_id` INT NOT NULL COMMENT 'Target category ID',
    `month` VARCHAR(7) NOT NULL COMMENT 'Target month in YYYY-MM format',
    `monthly_limit` DECIMAL(10,2) NOT NULL COMMENT 'Max category expenditure ceiling',
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Record timestamp',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_cat_budgets_user_cat_month` (`user_id`, `category_id`, `month`),
    KEY `idx_cat_budgets_user_month` (`user_id`, `month`),
    CONSTRAINT `fk_cat_budgets_user` FOREIGN KEY (`user_id`)
        REFERENCES `users` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_cat_budgets_category` FOREIGN KEY (`category_id`)
        REFERENCES `categories` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
COMMENT='Per-category monthly budget limits';

-- ==============================================================================
-- 8d. TABLE: recurring_expenses
-- Automated / scheduled recurring bills, EMIs, and subscriptions.
-- ==============================================================================
DROP TABLE IF EXISTS `recurring_expenses`;
CREATE TABLE `recurring_expenses` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `user_id` INT NOT NULL COMMENT 'Owner user ID',
    `category_id` INT DEFAULT NULL COMMENT 'Associated expense category ID',
    `account_id` INT DEFAULT NULL COMMENT 'Payment account / wallet ID',
    `title` VARCHAR(120) NOT NULL COMMENT 'Bill or subscription name (e.g. Rent, Netflix)',
    `amount` DECIMAL(10,2) NOT NULL COMMENT 'Recurring amount',
    `frequency` VARCHAR(20) NOT NULL DEFAULT 'monthly' COMMENT 'daily, weekly, monthly, or yearly',
    `interval_count` INT NOT NULL DEFAULT 1 COMMENT 'Repeat every N frequency units',
    `start_date` DATE NOT NULL COMMENT 'Schedule start date',
    `next_due_date` DATE NOT NULL COMMENT 'Next scheduled charge date',
    `last_logged_at` DATE DEFAULT NULL COMMENT 'Last date an expense was logged from this rule',
    `end_date` DATE DEFAULT NULL COMMENT 'Optional end date for fixed-term EMIs',
    `auto_log` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '1 = auto-insert into expenses when due, 0 = manual reminder',
    `is_active` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '1 = active, 0 = paused/completed',
    `note` VARCHAR(255) DEFAULT NULL COMMENT 'Optional note',
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_recurring_user_active_due` (`user_id`, `is_active`, `next_due_date`),
    CONSTRAINT `fk_recurring_user` FOREIGN KEY (`user_id`)
        REFERENCES `users` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_recurring_category` FOREIGN KEY (`category_id`)
        REFERENCES `categories` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
COMMENT='Recurring bills, EMIs, and subscriptions';

-- ==============================================================================
-- 8e. TABLE: payment_accounts & account_transfers
-- Payment methods, bank accounts, UPI, cash wallets, credit cards & transfers.
-- ==============================================================================
DROP TABLE IF EXISTS `account_transfers`;
DROP TABLE IF EXISTS `payment_accounts`;
CREATE TABLE `payment_accounts` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `user_id` INT NOT NULL COMMENT 'Owner user ID',
    `name` VARCHAR(80) NOT NULL COMMENT 'Wallet / Account name (e.g. Cash, HDFC UPI, ICICI Card)',
    `type` VARCHAR(30) NOT NULL DEFAULT 'bank' COMMENT 'cash, upi, bank, credit_card, wallet',
    `opening_balance` DECIMAL(12,2) NOT NULL DEFAULT 0.00 COMMENT 'Opening balance',
    `credit_limit` DECIMAL(12,2) DEFAULT NULL COMMENT 'Credit limit (only for credit_card)',
    `color` VARCHAR(30) NOT NULL DEFAULT 'emerald' COMMENT 'UI theme accent color',
    `is_default` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Default payment method flag',
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_payment_accounts_user` (`user_id`),
    CONSTRAINT `fk_payment_accounts_user` FOREIGN KEY (`user_id`)
        REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
COMMENT='User payment accounts and wallets';

CREATE TABLE `account_transfers` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `user_id` INT NOT NULL COMMENT 'Owner user ID',
    `from_account_id` INT NOT NULL COMMENT 'Source account ID',
    `to_account_id` INT NOT NULL COMMENT 'Destination account ID',
    `amount` DECIMAL(12,2) NOT NULL COMMENT 'Transferred amount',
    `transfer_date` DATE NOT NULL COMMENT 'Date of transfer',
    `note` VARCHAR(255) DEFAULT NULL COMMENT 'Optional memo',
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_transfers_user_date` (`user_id`, `transfer_date`),
    CONSTRAINT `fk_transfers_user` FOREIGN KEY (`user_id`)
        REFERENCES `users` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_transfers_from` FOREIGN KEY (`from_account_id`)
        REFERENCES `payment_accounts` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_transfers_to` FOREIGN KEY (`to_account_id`)
        REFERENCES `payment_accounts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
COMMENT='Account-to-account transfers and credit card bill payments';

-- ==============================================================================
-- 8f. TABLE: savings_goals & goal_transactions
-- Savings targets, progress tracking, deposits, and withdrawals.
-- ==============================================================================
DROP TABLE IF EXISTS `goal_transactions`;
DROP TABLE IF EXISTS `savings_goals`;
CREATE TABLE `savings_goals` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `user_id` INT NOT NULL COMMENT 'Owner user ID',
    `title` VARCHAR(120) NOT NULL COMMENT 'Goal name (Emergency Fund, Laptop, Trip)',
    `category` VARCHAR(60) NOT NULL DEFAULT 'General' COMMENT 'Goal category',
    `target_amount` DECIMAL(12,2) NOT NULL COMMENT 'Target amount to save',
    `saved_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00 COMMENT 'Current saved balance',
    `target_date` DATE DEFAULT NULL COMMENT 'Optional deadline date',
    `priority` VARCHAR(20) NOT NULL DEFAULT 'medium' COMMENT 'high, medium, low',
    `color` VARCHAR(30) NOT NULL DEFAULT 'emerald' COMMENT 'UI theme color',
    `status` VARCHAR(20) NOT NULL DEFAULT 'active' COMMENT 'active, completed, paused',
    `note` VARCHAR(255) DEFAULT NULL COMMENT 'Optional note',
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_goals_user_status` (`user_id`, `status`),
    CONSTRAINT `fk_goals_user` FOREIGN KEY (`user_id`)
        REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
COMMENT='User savings goals and targets';

CREATE TABLE `goal_transactions` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `user_id` INT NOT NULL COMMENT 'Owner user ID',
    `goal_id` INT NOT NULL COMMENT 'Target savings goal ID',
    `account_id` INT DEFAULT NULL COMMENT 'Optional source/destination wallet ID',
    `type` VARCHAR(20) NOT NULL DEFAULT 'deposit' COMMENT 'deposit or withdraw',
    `amount` DECIMAL(12,2) NOT NULL COMMENT 'Contribution or withdrawal amount',
    `transaction_date` DATE NOT NULL COMMENT 'Transaction date',
    `note` VARCHAR(255) DEFAULT NULL COMMENT 'Optional memo',
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_goal_tx_goal_date` (`goal_id`, `transaction_date`),
    KEY `idx_goal_tx_user` (`user_id`),
    CONSTRAINT `fk_goal_tx_user` FOREIGN KEY (`user_id`)
        REFERENCES `users` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_goal_tx_goal` FOREIGN KEY (`goal_id`)
        REFERENCES `savings_goals` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
COMMENT='Savings goal contributions and withdrawal ledger';

-- ==============================================================================
-- 8g. TABLE: user_preferences
-- Per-user currency, locale, custom budget alert threshold, and email prefs.
-- ==============================================================================
DROP TABLE IF EXISTS `user_preferences`;
CREATE TABLE `user_preferences` (
    `user_id` INT NOT NULL COMMENT 'Owner user ID',
    `currency` VARCHAR(10) NOT NULL DEFAULT 'INR' COMMENT 'Preferred ISO currency (INR, USD, EUR, GBP)',
    `locale` VARCHAR(20) NOT NULL DEFAULT 'en-IN' COMMENT 'Formatting locale',
    `budget_alert_threshold` INT NOT NULL DEFAULT 80 COMMENT 'Custom warning alert % (50-99)',
    `email_alerts_enabled` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Send budget alert emails via SMTP',
    `weekly_digest_enabled` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Weekly summary digest preference',
    `upi_id` VARCHAR(120) DEFAULT NULL COMMENT 'User UPI VPA for receiving split/udhar payments',
    `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`user_id`),
    CONSTRAINT `fk_user_prefs_user` FOREIGN KEY (`user_id`)
        REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
COMMENT='User currency, notification threshold, and email preferences';

-- ==============================================================================
-- 8h. TABLE: split_contacts, split_expenses, split_shares, split_settlements
-- Split bills & Udhar (Len-Den) contacts, shares, and settlement ledger.
-- ==============================================================================
DROP TABLE IF EXISTS `split_settlements`;
DROP TABLE IF EXISTS `split_shares`;
DROP TABLE IF EXISTS `split_expenses`;
DROP TABLE IF EXISTS `split_contacts`;

CREATE TABLE `split_contacts` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `user_id` INT NOT NULL COMMENT 'Owner user ID',
    `name` VARCHAR(100) NOT NULL COMMENT 'Friend / contact name',
    `phone` VARCHAR(30) DEFAULT NULL COMMENT 'Optional phone number',
    `email` VARCHAR(120) DEFAULT NULL COMMENT 'Optional email address',
    `note` VARCHAR(255) DEFAULT NULL COMMENT 'Optional note',
    `last_reminded_at` TIMESTAMP NULL DEFAULT NULL COMMENT 'Timestamp of last WhatsApp/UPI reminder',
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_split_contacts_user` (`user_id`),
    CONSTRAINT `fk_split_contacts_user` FOREIGN KEY (`user_id`)
        REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
COMMENT='Friends and contacts for bill splitting and Udhar';

CREATE TABLE `split_expenses` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `user_id` INT NOT NULL COMMENT 'Owner user ID',
    `title` VARCHAR(150) NOT NULL COMMENT 'Bill or Udhar title',
    `total_amount` DECIMAL(12,2) NOT NULL COMMENT 'Total bill or Udhar amount',
    `paid_by` VARCHAR(20) NOT NULL DEFAULT 'me' COMMENT 'me or contact',
    `paid_by_contact_id` INT DEFAULT NULL COMMENT 'Contact who paid when paid_by = contact',
    `split_type` VARCHAR(20) NOT NULL DEFAULT 'equal' COMMENT 'equal, exact, percentage, or udhar',
    `transaction_date` DATE NOT NULL COMMENT 'Date of transaction',
    `category_id` INT DEFAULT NULL COMMENT 'Optional expense category',
    `note` VARCHAR(255) DEFAULT NULL COMMENT 'Optional note',
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_split_expenses_user_date` (`user_id`, `transaction_date`),
    CONSTRAINT `fk_split_expenses_user` FOREIGN KEY (`user_id`)
        REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
COMMENT='Shared bills and direct Udhar transactions';

CREATE TABLE `split_shares` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `user_id` INT NOT NULL COMMENT 'Owner user ID',
    `split_expense_id` INT NOT NULL COMMENT 'Parent split expense ID',
    `contact_id` INT NOT NULL COMMENT 'Participant contact ID',
    `direction` VARCHAR(20) NOT NULL DEFAULT 'they_owe' COMMENT 'they_owe or i_owe',
    `amount` DECIMAL(12,2) NOT NULL COMMENT 'Share amount',
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_split_shares_user_contact` (`user_id`, `contact_id`),
    KEY `idx_split_shares_expense` (`split_expense_id`),
    CONSTRAINT `fk_split_shares_user` FOREIGN KEY (`user_id`)
        REFERENCES `users` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_split_shares_expense` FOREIGN KEY (`split_expense_id`)
        REFERENCES `split_expenses` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_split_shares_contact` FOREIGN KEY (`contact_id`)
        REFERENCES `split_contacts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
COMMENT='Per-contact owed shares from split bills and Udhar';

CREATE TABLE `split_settlements` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `user_id` INT NOT NULL COMMENT 'Owner user ID',
    `contact_id` INT NOT NULL COMMENT 'Settled contact ID',
    `direction` VARCHAR(20) NOT NULL COMMENT 'received (they paid me) or paid (i paid them)',
    `amount` DECIMAL(12,2) NOT NULL COMMENT 'Settled amount',
    `settlement_date` DATE NOT NULL COMMENT 'Date settled',
    `account_id` INT DEFAULT NULL COMMENT 'Optional wallet reference',
    `note` VARCHAR(255) DEFAULT NULL COMMENT 'Optional memo',
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_split_settlements_user_contact` (`user_id`, `contact_id`),
    CONSTRAINT `fk_split_settlements_user` FOREIGN KEY (`user_id`)
        REFERENCES `users` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_split_settlements_contact` FOREIGN KEY (`contact_id`)
        REFERENCES `split_contacts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
COMMENT='Settlement payments between user and contacts';

-- ==============================================================================
-- 8i. TABLE: expense_receipts
-- Stores compressed receipt images and PDFs linked to expenses.
-- ==============================================================================
DROP TABLE IF EXISTS `expense_receipts`;
CREATE TABLE `expense_receipts` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `user_id` INT NOT NULL COMMENT 'Owner user ID',
    `expense_id` INT NOT NULL COMMENT 'Linked expense ID',
    `file_name` VARCHAR(180) NOT NULL COMMENT 'Original filename',
    `mime_type` VARCHAR(80) NOT NULL COMMENT 'image/jpeg, image/png, image/webp, application/pdf',
    `file_size` INT NOT NULL DEFAULT 0 COMMENT 'Byte length',
    `data_url` MEDIUMTEXT NOT NULL COMMENT 'Base64 data URL payload',
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_receipts_expense` (`expense_id`),
    KEY `idx_receipts_user` (`user_id`),
    CONSTRAINT `fk_receipts_user` FOREIGN KEY (`user_id`)
        REFERENCES `users` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_receipts_expense` FOREIGN KEY (`expense_id`)
        REFERENCES `expenses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
COMMENT='Bill and receipt attachments per expense';

-- ==============================================================================
-- 8j. TABLE: admin_broadcasts
-- Audit log of system-wide broadcast notifications sent by admins.
-- ==============================================================================
DROP TABLE IF EXISTS `admin_broadcasts`;
CREATE TABLE `admin_broadcasts` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `admin_id` INT DEFAULT NULL COMMENT 'Sender admin user ID',
    `type` VARCHAR(50) NOT NULL DEFAULT 'announcement' COMMENT 'announcement, info, warning, success, danger',
    `title` VARCHAR(140) NOT NULL COMMENT 'Broadcast heading',
    `message` TEXT NOT NULL COMMENT 'Broadcast message body',
    `recipient_count` INT NOT NULL DEFAULT 0 COMMENT 'Number of users notified',
    `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_admin_broadcasts_created` (`created_at`),
    CONSTRAINT `fk_broadcasts_admin` FOREIGN KEY (`admin_id`)
        REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
COMMENT='Admin system-wide broadcast notifications log';

-- Re-enable foreign key checks
SET FOREIGN_KEY_CHECKS = 1;

-- ==============================================================================
-- 9. OPTIONAL SEED DATA (TEMPLATES)
-- Default categories and admin account
-- ==============================================================================

-- Example Super Admin Account (Password: Admin12345)
-- Hash generated using bcrypt salt 10
INSERT INTO `users` (`name`, `email`, `password`, `role`)
VALUES (
    'Admin Sandeep',
    'sandeep@gmail.com',
    '$2b$10$w8T9Vv8Fm0U3Xm6Z0L3z4OD2T2xZ7Fm1j6M3Q8H6K5Y4L2M1N0O1P',
    'admin'
) ON DUPLICATE KEY UPDATE `role` = 'admin';

-- ==============================================================================
-- END OF SCHEMA DEFINITION
-- ==============================================================================

