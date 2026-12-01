const db = require("../config/db");

const getContactsWithBalances = async (userId) => {
    await db.ensureFeatureTables?.();

    const query = `
        SELECT
            c.*,
            COALESCE(sh.they_owe_total, 0) AS they_owe_total,
            COALESCE(sh.i_owe_total, 0) AS i_owe_total,
            COALESCE(sh.shares_count, 0) AS shares_count,
            COALESCE(st.received_total, 0) AS received_total,
            COALESCE(st.paid_total, 0) AS paid_total,
            COALESCE(st.settlements_count, 0) AS settlements_count
        FROM split_contacts c
        LEFT JOIN (
            SELECT
                contact_id,
                SUM(CASE WHEN direction = 'they_owe' THEN amount ELSE 0 END) AS they_owe_total,
                SUM(CASE WHEN direction = 'i_owe' THEN amount ELSE 0 END) AS i_owe_total,
                COUNT(*) AS shares_count
            FROM split_shares
            WHERE user_id = ?
            GROUP BY contact_id
        ) sh ON sh.contact_id = c.id
        LEFT JOIN (
            SELECT
                contact_id,
                SUM(CASE WHEN direction = 'received' THEN amount ELSE 0 END) AS received_total,
                SUM(CASE WHEN direction = 'paid' THEN amount ELSE 0 END) AS paid_total,
                COUNT(*) AS settlements_count
            FROM split_settlements
            WHERE user_id = ?
            GROUP BY contact_id
        ) st ON st.contact_id = c.id
        WHERE c.user_id = ?
        ORDER BY c.name ASC
    `;

    const [rows] = await db.query(query, [userId, userId, userId]);
    return rows;
};

const getContactById = async (id, userId) => {
    await db.ensureFeatureTables?.();
    const [rows] = await db.query(
        `SELECT * FROM split_contacts WHERE id = ? AND user_id = ?`,
        [id, userId]
    );
    return rows[0] || null;
};

const createContact = async ({ userId, name, phone, email, note }) => {
    await db.ensureFeatureTables?.();
    const [result] = await db.query(
        `INSERT INTO split_contacts (user_id, name, phone, email, note)
         VALUES (?, ?, ?, ?, ?)`,
        [userId, name, phone || null, email || null, note || null]
    );
    return result;
};

const updateContact = async (id, userId, { name, phone, email, note }) => {
    await db.ensureFeatureTables?.();
    const [result] = await db.query(
        `UPDATE split_contacts
         SET name = ?, phone = ?, email = ?, note = ?
         WHERE id = ? AND user_id = ?`,
        [name, phone || null, email || null, note || null, id, userId]
    );
    return result;
};

const deleteContact = async (id, userId) => {
    await db.ensureFeatureTables?.();
    const [result] = await db.query(
        `DELETE FROM split_contacts WHERE id = ? AND user_id = ?`,
        [id, userId]
    );
    return result;
};

const createSplitBillWithShares = async ({
    userId,
    title,
    totalAmount,
    paidBy,
    paidByContactId,
    splitType,
    transactionDate,
    categoryId,
    note,
    shares,
}) => {
    await db.ensureFeatureTables?.();
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();

        const [billRes] = await conn.query(
            `INSERT INTO split_expenses (
                user_id, title, total_amount, paid_by, paid_by_contact_id,
                split_type, transaction_date, category_id, note
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                userId,
                title,
                Number(totalAmount),
                paidBy,
                paidByContactId || null,
                splitType,
                transactionDate,
                categoryId || null,
                note || null,
            ]
        );

        const billId = billRes.insertId;

        if (shares.length > 0) {
            const placeholders = shares.map(() => "(?, ?, ?, ?, ?)").join(", ");
            const values = [];
            shares.forEach((s) => {
                values.push(userId, billId, s.contactId, s.direction, Number(s.amount));
            });
            await conn.query(
                `INSERT INTO split_shares (user_id, split_expense_id, contact_id, direction, amount)
                 VALUES ${placeholders}`,
                values
            );
        }

        await conn.commit();
        return { id: billId };
    } catch (err) {
        await conn.rollback();
        throw err;
    } finally {
        conn.release();
    }
};

const getSplitBillsWithShares = async (userId, limit = 100) => {
    await db.ensureFeatureTables?.();

    const [bills] = await db.query(
        `SELECT se.*, c.name AS category_name, pc.name AS paid_by_contact_name
         FROM split_expenses se
         LEFT JOIN categories c ON se.category_id = c.id
         LEFT JOIN split_contacts pc ON se.paid_by_contact_id = pc.id
         WHERE se.user_id = ?
         ORDER BY se.transaction_date DESC, se.id DESC
         LIMIT ?`,
        [userId, Number(limit) || 100]
    );

    if (bills.length === 0) return [];

    const billIds = bills.map((b) => b.id);
    const placeholders = billIds.map(() => "?").join(", ");
    const [shareRows] = await db.query(
        `SELECT ss.*, sc.name AS contact_name
         FROM split_shares ss
         JOIN split_contacts sc ON ss.contact_id = sc.id
         WHERE ss.user_id = ? AND ss.split_expense_id IN (${placeholders})`,
        [userId, ...billIds]
    );

    const sharesByBill = new Map();
    shareRows.forEach((sr) => {
        if (!sharesByBill.has(sr.split_expense_id)) {
            sharesByBill.set(sr.split_expense_id, []);
        }
        sharesByBill.get(sr.split_expense_id).push({
            id: sr.id,
            contact_id: sr.contact_id,
            contact_name: sr.contact_name,
            direction: sr.direction,
            amount: Number(sr.amount || 0),
        });
    });

    return bills.map((b) => ({
        ...b,
        total_amount: Number(b.total_amount || 0),
        shares: sharesByBill.get(b.id) || [],
    }));
};

const deleteSplitBill = async (id, userId) => {
    await db.ensureFeatureTables?.();
    const [result] = await db.query(
        `DELETE FROM split_expenses WHERE id = ? AND user_id = ?`,
        [id, userId]
    );
    return result;
};

const createSettlement = async ({
    userId,
    contactId,
    direction,
    amount,
    settlementDate,
    accountId,
    note,
}) => {
    await db.ensureFeatureTables?.();
    const [result] = await db.query(
        `INSERT INTO split_settlements (
            user_id, contact_id, direction, amount, settlement_date, account_id, note
         ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
            userId,
            contactId,
            direction,
            Number(amount),
            settlementDate,
            accountId || null,
            note || null,
        ]
    );
    return result;
};

const getSettlements = async (userId, limit = 100) => {
    await db.ensureFeatureTables?.();
    const [rows] = await db.query(
        `SELECT st.*, sc.name AS contact_name, a.name AS account_name
         FROM split_settlements st
         JOIN split_contacts sc ON st.contact_id = sc.id
         LEFT JOIN payment_accounts a ON st.account_id = a.id
         WHERE st.user_id = ?
         ORDER BY st.settlement_date DESC, st.id DESC
         LIMIT ?`,
        [userId, Number(limit) || 100]
    );
    return rows.map((r) => ({
        ...r,
        amount: Number(r.amount || 0),
    }));
};

const deleteSettlement = async (id, userId) => {
    await db.ensureFeatureTables?.();
    const [result] = await db.query(
        `DELETE FROM split_settlements WHERE id = ? AND user_id = ?`,
        [id, userId]
    );
    return result;
};

const markContactReminded = async (id, userId) => {
    await db.ensureFeatureTables?.();
    const [result] = await db.query(
        `UPDATE split_contacts SET last_reminded_at = NOW() WHERE id = ? AND user_id = ?`,
        [id, userId]
    );
    return result;
};

module.exports = {
    getContactsWithBalances,
    getContactById,
    createContact,
    updateContact,
    deleteContact,
    createSplitBillWithShares,
    getSplitBillsWithShares,
    deleteSplitBill,
    createSettlement,
    getSettlements,
    deleteSettlement,
    markContactReminded,
};
