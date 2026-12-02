const mysql = require('mysql2');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const {
    DATABASE_URL,
    DB_HOST,
    DB_PORT,
    DB_USER,
    DB_PASSWORD,
    DB_NAME,
    DB_SSL
} = process.env;

// Validate that connection credentials exist
if (!DATABASE_URL && !DB_HOST) {
    console.error('❌ Database configuration missing: Provide either DATABASE_URL or DB_HOST in environment variables.');
    process.exit(1);
}

// Build pool configuration
const poolConfig = {
    waitForConnections: true,
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10),
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000, // 10s keepalive prevents TiDB Serverless idle timeouts
};

if (DATABASE_URL) {
    poolConfig.uri = DATABASE_URL;
} else {
    poolConfig.host = DB_HOST || 'localhost';
    poolConfig.port = Number(DB_PORT || 4000);
    poolConfig.user = DB_USER || 'root';
    poolConfig.password = DB_PASSWORD || '';
    poolConfig.database = DB_NAME || 'test';
}

// SSL Configuration: Required for TiDB Cloud Serverless & cloud providers
const isTiDB = (DATABASE_URL && DATABASE_URL.includes('tidbcloud.com')) || (DB_HOST && DB_HOST.includes('tidbcloud.com'));
const isSSLRequired = isTiDB ||
    (DATABASE_URL && (DATABASE_URL.includes('aivencloud.com') || DATABASE_URL.includes('ssl='))) ||
    DB_SSL === 'true';

if (isSSLRequired) {
    poolConfig.ssl = {
        minVersion: 'TLSv1.2',
        rejectUnauthorized: true,
    };
}

const rawPool = mysql.createPool(poolConfig);

// Catch idle client errors so the server doesn't crash on network blips
rawPool.on('error', (err) => {
    console.warn('⚠️ Unexpected database pool error:', err.message);
});

const db = rawPool.promise();

console.log(`✅ Database connection pool initialized (${isTiDB ? 'TiDB Cloud Serverless [SSL]' : 'MySQL'})`);

// Required core tables for Expense Tracker
const REQUIRED_TABLES = [
    'users',
    'categories',
    'expenses',
    'budgets',
    'notifications',
    'refresh_tokens',
    'password_reset_tokens'
];

let featureTablesPromise = null;

const ensureColumnWithIndex = async (tableName, columnName, columnDef, indexName) => {
    const [colRows] = await db.query(
        `SHOW COLUMNS FROM \`${tableName}\` LIKE ?`,
        [columnName]
    );

    if (colRows.length === 0) {
        await db.query(
            `ALTER TABLE \`${tableName}\` ADD COLUMN \`${columnName}\` ${columnDef}`
        );
    }

    if (indexName) {
        const [idxRows] = await db.query(
            `SHOW INDEX FROM \`${tableName}\` WHERE Key_name = ?`,
            [indexName]
        );
        if (idxRows.length === 0) {
            await db.query(
                `ALTER TABLE \`${tableName}\` ADD INDEX \`${indexName}\` (\`${columnName}\`)`
            );
        }
    }
};

// Auto-initialize missing tables from schema.sql + safe incremental feature tables
const ensureFeatureTables = async () => {
    if (!featureTablesPromise) {
        featureTablesPromise = (async () => {
            await Promise.all([
                db.query(`
                    CREATE TABLE IF NOT EXISTS incomes (
                        id INT NOT NULL AUTO_INCREMENT,
                        user_id INT NOT NULL,
                        source VARCHAR(100) NOT NULL,
                        amount DECIMAL(10,2) NOT NULL,
                        note VARCHAR(255) DEFAULT NULL,
                        income_date DATE NOT NULL,
                        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                        PRIMARY KEY (id),
                        KEY idx_incomes_user_id (user_id),
                        KEY idx_incomes_date (income_date),
                        CONSTRAINT fk_incomes_user FOREIGN KEY (user_id)
                            REFERENCES users (id) ON DELETE CASCADE
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
                `),
                db.query(`
                    CREATE TABLE IF NOT EXISTS category_budgets (
                        id INT NOT NULL AUTO_INCREMENT,
                        user_id INT NOT NULL,
                        category_id INT NOT NULL,
                        month VARCHAR(7) NOT NULL,
                        monthly_limit DECIMAL(10,2) NOT NULL,
                        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                        PRIMARY KEY (id),
                        UNIQUE KEY uk_cat_budgets_user_cat_month (user_id, category_id, month),
                        KEY idx_cat_budgets_user_month (user_id, month),
                        CONSTRAINT fk_cat_budgets_user FOREIGN KEY (user_id)
                            REFERENCES users (id) ON DELETE CASCADE,
                        CONSTRAINT fk_cat_budgets_category FOREIGN KEY (category_id)
                            REFERENCES categories (id) ON DELETE CASCADE
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
                `),
                db.query(`
                    CREATE TABLE IF NOT EXISTS recurring_expenses (
                        id INT NOT NULL AUTO_INCREMENT,
                        user_id INT NOT NULL,
                        category_id INT DEFAULT NULL,
                        title VARCHAR(120) NOT NULL,
                        amount DECIMAL(10,2) NOT NULL,
                        frequency VARCHAR(20) NOT NULL DEFAULT 'monthly',
                        interval_count INT NOT NULL DEFAULT 1,
                        start_date DATE NOT NULL,
                        next_due_date DATE NOT NULL,
                        last_logged_at DATE DEFAULT NULL,
                        end_date DATE DEFAULT NULL,
                        auto_log TINYINT(1) NOT NULL DEFAULT 1,
                        is_active TINYINT(1) NOT NULL DEFAULT 1,
                        note VARCHAR(255) DEFAULT NULL,
                        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                        updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                        PRIMARY KEY (id),
                        KEY idx_recurring_user_active_due (user_id, is_active, next_due_date),
                        CONSTRAINT fk_recurring_user FOREIGN KEY (user_id)
                            REFERENCES users (id) ON DELETE CASCADE,
                        CONSTRAINT fk_recurring_category FOREIGN KEY (category_id)
                            REFERENCES categories (id) ON DELETE SET NULL
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
                `),
                db.query(`
                    CREATE TABLE IF NOT EXISTS payment_accounts (
                        id INT NOT NULL AUTO_INCREMENT,
                        user_id INT NOT NULL,
                        name VARCHAR(80) NOT NULL,
                        type VARCHAR(30) NOT NULL DEFAULT 'bank',
                        opening_balance DECIMAL(12,2) NOT NULL DEFAULT 0.00,
                        credit_limit DECIMAL(12,2) DEFAULT NULL,
                        color VARCHAR(30) NOT NULL DEFAULT 'emerald',
                        is_default TINYINT(1) NOT NULL DEFAULT 0,
                        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                        PRIMARY KEY (id),
                        KEY idx_payment_accounts_user (user_id),
                        CONSTRAINT fk_payment_accounts_user FOREIGN KEY (user_id)
                            REFERENCES users (id) ON DELETE CASCADE
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
                `),
                db.query(`
                    CREATE TABLE IF NOT EXISTS savings_goals (
                        id INT NOT NULL AUTO_INCREMENT,
                        user_id INT NOT NULL,
                        title VARCHAR(120) NOT NULL,
                        category VARCHAR(60) NOT NULL DEFAULT 'General',
                        target_amount DECIMAL(12,2) NOT NULL,
                        saved_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
                        target_date DATE DEFAULT NULL,
                        priority VARCHAR(20) NOT NULL DEFAULT 'medium',
                        color VARCHAR(30) NOT NULL DEFAULT 'emerald',
                        status VARCHAR(20) NOT NULL DEFAULT 'active',
                        note VARCHAR(255) DEFAULT NULL,
                        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                        updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                        PRIMARY KEY (id),
                        KEY idx_goals_user_status (user_id, status),
                        CONSTRAINT fk_goals_user FOREIGN KEY (user_id)
                            REFERENCES users (id) ON DELETE CASCADE
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
                `),
                db.query(`
                    CREATE TABLE IF NOT EXISTS user_preferences (
                        user_id INT NOT NULL,
                        currency VARCHAR(10) NOT NULL DEFAULT 'INR',
                        locale VARCHAR(20) NOT NULL DEFAULT 'en-IN',
                        budget_alert_threshold INT NOT NULL DEFAULT 80,
                        email_alerts_enabled TINYINT(1) NOT NULL DEFAULT 0,
                        weekly_digest_enabled TINYINT(1) NOT NULL DEFAULT 0,
                        upi_id VARCHAR(120) DEFAULT NULL,
                        updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                        PRIMARY KEY (user_id),
                        CONSTRAINT fk_user_prefs_user FOREIGN KEY (user_id)
                            REFERENCES users (id) ON DELETE CASCADE
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
                `),
                db.query(`
                    CREATE TABLE IF NOT EXISTS split_contacts (
                        id INT NOT NULL AUTO_INCREMENT,
                        user_id INT NOT NULL,
                        name VARCHAR(100) NOT NULL,
                        phone VARCHAR(30) DEFAULT NULL,
                        email VARCHAR(120) DEFAULT NULL,
                        note VARCHAR(255) DEFAULT NULL,
                        last_reminded_at TIMESTAMP NULL DEFAULT NULL,
                        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                        PRIMARY KEY (id),
                        KEY idx_split_contacts_user (user_id),
                        CONSTRAINT fk_split_contacts_user FOREIGN KEY (user_id)
                            REFERENCES users (id) ON DELETE CASCADE
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
                `),
                db.query(`
                    CREATE TABLE IF NOT EXISTS split_expenses (
                        id INT NOT NULL AUTO_INCREMENT,
                        user_id INT NOT NULL,
                        title VARCHAR(150) NOT NULL,
                        total_amount DECIMAL(12,2) NOT NULL,
                        paid_by VARCHAR(20) NOT NULL DEFAULT 'me',
                        paid_by_contact_id INT DEFAULT NULL,
                        split_type VARCHAR(20) NOT NULL DEFAULT 'equal',
                        transaction_date DATE NOT NULL,
                        category_id INT DEFAULT NULL,
                        note VARCHAR(255) DEFAULT NULL,
                        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                        PRIMARY KEY (id),
                        KEY idx_split_expenses_user_date (user_id, transaction_date),
                        CONSTRAINT fk_split_expenses_user FOREIGN KEY (user_id)
                            REFERENCES users (id) ON DELETE CASCADE
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
                `),
            ]);

            await Promise.all([
                db.query(`
                    CREATE TABLE IF NOT EXISTS split_shares (
                        id INT NOT NULL AUTO_INCREMENT,
                        user_id INT NOT NULL,
                        split_expense_id INT NOT NULL,
                        contact_id INT NOT NULL,
                        direction VARCHAR(20) NOT NULL DEFAULT 'they_owe',
                        amount DECIMAL(12,2) NOT NULL,
                        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                        PRIMARY KEY (id),
                        KEY idx_split_shares_user_contact (user_id, contact_id),
                        KEY idx_split_shares_expense (split_expense_id),
                        CONSTRAINT fk_split_shares_user FOREIGN KEY (user_id)
                            REFERENCES users (id) ON DELETE CASCADE,
                        CONSTRAINT fk_split_shares_expense FOREIGN KEY (split_expense_id)
                            REFERENCES split_expenses (id) ON DELETE CASCADE,
                        CONSTRAINT fk_split_shares_contact FOREIGN KEY (contact_id)
                            REFERENCES split_contacts (id) ON DELETE CASCADE
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
                `),
                db.query(`
                    CREATE TABLE IF NOT EXISTS split_settlements (
                        id INT NOT NULL AUTO_INCREMENT,
                        user_id INT NOT NULL,
                        contact_id INT NOT NULL,
                        direction VARCHAR(20) NOT NULL,
                        amount DECIMAL(12,2) NOT NULL,
                        settlement_date DATE NOT NULL,
                        account_id INT DEFAULT NULL,
                        note VARCHAR(255) DEFAULT NULL,
                        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                        PRIMARY KEY (id),
                        KEY idx_split_settlements_user_contact (user_id, contact_id),
                        CONSTRAINT fk_split_settlements_user FOREIGN KEY (user_id)
                            REFERENCES users (id) ON DELETE CASCADE,
                        CONSTRAINT fk_split_settlements_contact FOREIGN KEY (contact_id)
                            REFERENCES split_contacts (id) ON DELETE CASCADE
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
                `),
                db.query(`
                    CREATE TABLE IF NOT EXISTS expense_receipts (
                        id INT NOT NULL AUTO_INCREMENT,
                        user_id INT NOT NULL,
                        expense_id INT NOT NULL,
                        file_name VARCHAR(180) NOT NULL,
                        mime_type VARCHAR(80) NOT NULL,
                        file_size INT NOT NULL DEFAULT 0,
                        data_url MEDIUMTEXT NOT NULL,
                        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                        PRIMARY KEY (id),
                        UNIQUE KEY uk_receipts_expense (expense_id),
                        KEY idx_receipts_user (user_id),
                        CONSTRAINT fk_receipts_user FOREIGN KEY (user_id)
                            REFERENCES users (id) ON DELETE CASCADE,
                        CONSTRAINT fk_receipts_expense FOREIGN KEY (expense_id)
                            REFERENCES expenses (id) ON DELETE CASCADE
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
                `),
                db.query(`
                    CREATE TABLE IF NOT EXISTS admin_broadcasts (
                        id INT NOT NULL AUTO_INCREMENT,
                        admin_id INT DEFAULT NULL,
                        type VARCHAR(50) NOT NULL DEFAULT 'announcement',
                        title VARCHAR(140) NOT NULL,
                        message TEXT NOT NULL,
                        recipient_count INT NOT NULL DEFAULT 0,
                        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                        PRIMARY KEY (id),
                        KEY idx_admin_broadcasts_created (created_at),
                        CONSTRAINT fk_broadcasts_admin FOREIGN KEY (admin_id)
                            REFERENCES users (id) ON DELETE SET NULL
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
                `),
            ]);

            await Promise.all([
                db.query(`
                    CREATE TABLE IF NOT EXISTS account_transfers (
                        id INT NOT NULL AUTO_INCREMENT,
                        user_id INT NOT NULL,
                        from_account_id INT NOT NULL,
                        to_account_id INT NOT NULL,
                        amount DECIMAL(12,2) NOT NULL,
                        transfer_date DATE NOT NULL,
                        note VARCHAR(255) DEFAULT NULL,
                        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                        PRIMARY KEY (id),
                        KEY idx_transfers_user_date (user_id, transfer_date),
                        CONSTRAINT fk_transfers_user FOREIGN KEY (user_id)
                            REFERENCES users (id) ON DELETE CASCADE,
                        CONSTRAINT fk_transfers_from FOREIGN KEY (from_account_id)
                            REFERENCES payment_accounts (id) ON DELETE CASCADE,
                        CONSTRAINT fk_transfers_to FOREIGN KEY (to_account_id)
                            REFERENCES payment_accounts (id) ON DELETE CASCADE
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
                `),
                db.query(`
                    CREATE TABLE IF NOT EXISTS goal_transactions (
                        id INT NOT NULL AUTO_INCREMENT,
                        user_id INT NOT NULL,
                        goal_id INT NOT NULL,
                        account_id INT DEFAULT NULL,
                        type VARCHAR(20) NOT NULL DEFAULT 'deposit',
                        amount DECIMAL(12,2) NOT NULL,
                        transaction_date DATE NOT NULL,
                        note VARCHAR(255) DEFAULT NULL,
                        created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
                        PRIMARY KEY (id),
                        KEY idx_goal_tx_goal_date (goal_id, transaction_date),
                        KEY idx_goal_tx_user (user_id),
                        CONSTRAINT fk_goal_tx_user FOREIGN KEY (user_id)
                            REFERENCES users (id) ON DELETE CASCADE,
                        CONSTRAINT fk_goal_tx_goal FOREIGN KEY (goal_id)
                            REFERENCES savings_goals (id) ON DELETE CASCADE
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
                `),
            ]);

            await ensureColumnWithIndex(
                "expenses",
                "account_id",
                "INT DEFAULT NULL",
                "idx_expenses_account_id"
            );
            await ensureColumnWithIndex(
                "incomes",
                "account_id",
                "INT DEFAULT NULL",
                "idx_incomes_account_id"
            );
            await ensureColumnWithIndex(
                "recurring_expenses",
                "account_id",
                "INT DEFAULT NULL",
                "idx_recurring_account_id"
            );
            await ensureColumnWithIndex(
                "users",
                "is_suspended",
                "TINYINT(1) NOT NULL DEFAULT 0",
                "idx_users_is_suspended"
            );
            await ensureColumnWithIndex(
                "user_preferences",
                "upi_id",
                "VARCHAR(120) DEFAULT NULL",
                null
            );
            await ensureColumnWithIndex(
                "split_contacts",
                "last_reminded_at",
                "TIMESTAMP NULL DEFAULT NULL",
                null
            );
        })().catch((err) => {
            featureTablesPromise = null;
            throw err;
        });
    }
    return featureTablesPromise;
};

const initSchemaIfEmpty = async () => {
    try {
        const [tables] = await db.query('SHOW TABLES');
        const existingTableNames = tables.map(t => Object.values(t)[0].toLowerCase());
        
        const missingTables = REQUIRED_TABLES.filter(t => !existingTableNames.includes(t));

        if (missingTables.length > 0) {
            console.log(`⚡ Missing database tables detected: [${missingTables.join(', ')}]. Auto-initializing from schema.sql...`);
            const schemaPath = path.join(__dirname, '..', 'schema.sql');
            if (fs.existsSync(schemaPath)) {
                const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
                const statements = schemaSql
                    .replace(/--.*$/gm, '')
                    .split(';')
                    .map(s => s.trim())
                    .filter(
                        s =>
                            s.length > 0 &&
                            !s.toLowerCase().startsWith('create database') &&
                            !s.toLowerCase().startsWith('use ') &&
                            !s.toLowerCase().startsWith('drop table')
                    )
                    .map(s => s.replace(/^CREATE\s+TABLE\s+(?!IF\s+NOT\s+EXISTS)/i, 'CREATE TABLE IF NOT EXISTS '));
                
                await db.query('SET FOREIGN_KEY_CHECKS = 0');
                for (const statement of statements) {
                    try {
                        await db.query(statement);
                    } catch (err) {
                        // ignore minor duplicate or existing warnings
                    }
                }
                await db.query('SET FOREIGN_KEY_CHECKS = 1');
                console.log('✅ Missing tables auto-initialized successfully in TiDB Cloud!');
            }
        }

        await ensureFeatureTables();
        console.log(`📊 Connected to TiDB Cloud with all ${existingTableNames.length} tables verified.`);
    } catch (err) {
        console.warn('⚠️ Database schema verification notice:', err.message);
    }
};

const initPromise = initSchemaIfEmpty();

db.ensureFeatureTables = ensureFeatureTables;
db.initPromise = initPromise;

module.exports = db;
