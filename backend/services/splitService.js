const {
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
} = require("../models/splitModel");
const { addExpense, assertCategoryAccess } = require("./expenseService");
const { assertAccountOwnership } = require("./accountService");

const createHttpError = (message, status = 400) => {
    const err = new Error(message);
    err.status = status;
    return err;
};

const toIsoDate = (date) => {
    if (!date) return null;
    if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}/.test(date)) {
        return date.slice(0, 10);
    }
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return null;
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
};

const formatContactRow = (row) => {
    const theyOweTotal = Number(row.they_owe_total || 0);
    const iOweTotal = Number(row.i_owe_total || 0);
    const receivedTotal = Number(row.received_total || 0);
    const paidTotal = Number(row.paid_total || 0);

    const netBalance = Number(
        (theyOweTotal - iOweTotal - receivedTotal + paidTotal).toFixed(2)
    );

    const status =
        netBalance > 0.01
            ? "owed_to_me"
            : netBalance < -0.01
              ? "i_owe"
              : "settled";

    return {
        id: row.id,
        user_id: row.user_id,
        name: row.name,
        phone: row.phone || "",
        email: row.email || "",
        note: row.note || "",
        they_owe_total: theyOweTotal,
        i_owe_total: iOweTotal,
        received_total: receivedTotal,
        paid_total: paidTotal,
        net_balance: Math.abs(netBalance) < 0.01 ? 0 : netBalance,
        status,
        activity_count: Number(row.shares_count || 0) + Number(row.settlements_count || 0),
        last_reminded_at: row.last_reminded_at || null,
        created_at: row.created_at,
    };
};

const fetchSplitsOverview = async (userId) => {
    const [rawContacts, bills, settlements] = await Promise.all([
        getContactsWithBalances(userId),
        getSplitBillsWithShares(userId, 100),
        getSettlements(userId, 100),
    ]);

    const contacts = rawContacts.map(formatContactRow);

    const totalToReceive = Number(
        contacts
            .filter((c) => c.net_balance > 0)
            .reduce((sum, c) => sum + c.net_balance, 0)
            .toFixed(2)
    );

    const totalToPay = Number(
        contacts
            .filter((c) => c.net_balance < 0)
            .reduce((sum, c) => sum + Math.abs(c.net_balance), 0)
            .toFixed(2)
    );

    return {
        contacts,
        bills: bills.map((b) => ({
            ...b,
            transaction_date: toIsoDate(b.transaction_date),
        })),
        settlements: settlements.map((s) => ({
            ...s,
            settlement_date: toIsoDate(s.settlement_date),
        })),
        summary: {
            total_contacts: contacts.length,
            unsettled_count: contacts.filter((c) => c.status !== "settled").length,
            settled_count: contacts.filter((c) => c.status === "settled").length,
            total_to_receive: totalToReceive,
            total_to_pay: totalToPay,
            net_position: Number((totalToReceive - totalToPay).toFixed(2)),
            total_bills_count: bills.length,
        },
    };
};

const addContact = async (userId, data) => {
    const res = await createContact({
        userId,
        name: String(data.name).trim(),
        phone: data.phone ? String(data.phone).trim() : null,
        email: data.email ? String(data.email).trim() : null,
        note: data.note ? String(data.note).trim() : null,
    });
    const created = await getContactById(res.insertId, userId);
    return created;
};

const editContact = async (id, userId, data) => {
    const existing = await getContactById(id, userId);
    if (!existing) {
        throw createHttpError("Contact not found", 404);
    }

    await updateContact(id, userId, {
        name: String(data.name).trim(),
        phone: data.phone ? String(data.phone).trim() : null,
        email: data.email ? String(data.email).trim() : null,
        note: data.note ? String(data.note).trim() : null,
    });

    return getContactById(id, userId);
};

const removeContact = async (id, userId) => {
    const result = await deleteContact(id, userId);
    if (result.affectedRows === 0) {
        throw createHttpError("Contact not found", 404);
    }
    return {
        success: true,
        message: "Contact deleted successfully",
    };
};

const verifyUserContacts = async (userId, contactIds = []) => {
    const uniqueIds = Array.from(
        new Set(contactIds.map((id) => Number(id)).filter((id) => id > 0))
    );
    const checks = await Promise.all(
        uniqueIds.map((cid) => getContactById(cid, userId))
    );
    if (checks.some((c) => !c)) {
        throw createHttpError("One or more selected contacts were not found", 404);
    }
    return uniqueIds;
};

const addSplitBill = async (userId, data) => {
    const {
        title,
        totalAmount,
        paidBy = "me",
        paidByContactId = null,
        splitType,
        transactionDate,
        categoryId = null,
        accountId = null,
        note = null,
        includeMe = true,
        participantIds = [],
        customShares = [],
        myShare = 0,
        direction = "they_owe",
        contactId = null,
        logMyShareToExpenses = false,
    } = data;

    const totalAmt = Number(totalAmount);
    const cleanType = String(splitType).toLowerCase();
    const cleanPaidBy = String(paidBy).toLowerCase() === "contact" ? "contact" : "me";
    const sharesToInsert = [];
    let resolvedMyShare = 0;
    let resolvedPaidByContactId = null;

    if (cleanType === "udhar") {
        const targetContactId = Number(contactId);
        if (!targetContactId) {
            throw createHttpError("Contact is required for Udhar entry", 400);
        }
        await verifyUserContacts(userId, [targetContactId]);

        const cleanDir = direction === "i_owe" ? "i_owe" : "they_owe";
        resolvedPaidByContactId = cleanDir === "i_owe" ? targetContactId : null;
        sharesToInsert.push({
            contactId: targetContactId,
            direction: cleanDir,
            amount: Number(totalAmt.toFixed(2)),
        });
    } else if (cleanType === "equal") {
        const cleanParticipants = await verifyUserContacts(userId, participantIds);
        if (cleanParticipants.length === 0) {
            throw createHttpError("Select at least one friend to split with", 400);
        }

        if (cleanPaidBy === "contact") {
            if (!paidByContactId) {
                throw createHttpError("Select who paid the bill", 400);
            }
            await verifyUserContacts(userId, [paidByContactId]);
            resolvedPaidByContactId = Number(paidByContactId);
        }

        const headcount = cleanParticipants.length + (includeMe ? 1 : 0);
        if (headcount < 2) {
            throw createHttpError("Need at least 2 participants for a split", 400);
        }

        const totalPaise = Math.round(totalAmt * 100);
        const basePaise = Math.floor(totalPaise / headcount);
        let remainder = totalPaise - basePaise * headcount;

        const participantAmounts = cleanParticipants.map((cid) => {
            const extra = remainder > 0 ? 1 : 0;
            if (remainder > 0) remainder -= 1;
            return { contactId: cid, amount: Number(((basePaise + extra) / 100).toFixed(2)) };
        });

        resolvedMyShare = includeMe ? Number((basePaise / 100).toFixed(2)) : 0;

        if (cleanPaidBy === "me") {
            participantAmounts.forEach((pa) => {
                if (pa.amount > 0) {
                    sharesToInsert.push({
                        contactId: pa.contactId,
                        direction: "they_owe",
                        amount: pa.amount,
                    });
                }
            });
        } else if (includeMe && resolvedMyShare > 0) {
            sharesToInsert.push({
                contactId: resolvedPaidByContactId,
                direction: "i_owe",
                amount: resolvedMyShare,
            });
        }
    } else if (cleanType === "exact" || cleanType === "percentage") {
        if (!Array.isArray(customShares) || customShares.length === 0) {
            throw createHttpError("Participant share breakdown is required", 400);
        }

        const cids = customShares.map((s) => Number(s.contactId));
        await verifyUserContacts(userId, cids);

        if (cleanPaidBy === "contact") {
            if (!paidByContactId) {
                throw createHttpError("Select who paid the bill", 400);
            }
            await verifyUserContacts(userId, [paidByContactId]);
            resolvedPaidByContactId = Number(paidByContactId);
        }

        const computedShares = customShares.map((s) => {
            const rawVal = Number(s.value || 0);
            if (!Number.isFinite(rawVal) || rawVal < 0) {
                throw createHttpError("Participant share values cannot be negative", 400);
            }
            const amt =
                cleanType === "percentage"
                    ? Number(((totalAmt * rawVal) / 100).toFixed(2))
                    : Number(rawVal.toFixed(2));
            return {
                contactId: Number(s.contactId),
                rawVal,
                amount: amt,
            };
        });

        const rawMyVal = Number(myShare || 0);
        if (!Number.isFinite(rawMyVal) || rawMyVal < 0) {
            throw createHttpError("Your share cannot be negative", 400);
        }
        resolvedMyShare =
            cleanType === "percentage"
                ? Number(((totalAmt * rawMyVal) / 100).toFixed(2))
                : Number(rawMyVal.toFixed(2));

        if (cleanType === "percentage") {
            const totalPct =
                computedShares.reduce((sum, s) => sum + s.rawVal, 0) + rawMyVal;
            if (Math.abs(totalPct - 100) > 0.5) {
                throw createHttpError("Percentages across all participants must total 100%", 400);
            }
        } else {
            const totalSum =
                computedShares.reduce((sum, s) => sum + s.amount, 0) + resolvedMyShare;
            if (Math.abs(totalSum - totalAmt) > 0.5) {
                throw createHttpError(
                    `Exact split amounts (${totalSum.toFixed(2)}) must equal total (${totalAmt.toFixed(2)})`,
                    400
                );
            }
        }

        if (cleanPaidBy === "me") {
            computedShares.forEach((s) => {
                if (s.amount > 0) {
                    sharesToInsert.push({
                        contactId: s.contactId,
                        direction: "they_owe",
                        amount: s.amount,
                    });
                }
            });
        } else if (resolvedMyShare > 0) {
            sharesToInsert.push({
                contactId: resolvedPaidByContactId,
                direction: "i_owe",
                amount: resolvedMyShare,
            });
        }
    }

    if (sharesToInsert.length === 0) {
        throw createHttpError("No valid owed shares resulted from this split", 400);
    }

    const verifiedCategoryId = categoryId
        ? await assertCategoryAccess(categoryId, userId)
        : null;
    const verifiedAccountId = accountId
        ? await assertAccountOwnership(accountId, userId)
        : null;

    const billResult = await createSplitBillWithShares({
        userId,
        title: String(title).trim(),
        totalAmount: totalAmt,
        paidBy: cleanType === "udhar" ? (direction === "i_owe" ? "contact" : "me") : cleanPaidBy,
        paidByContactId: resolvedPaidByContactId,
        splitType: cleanType,
        transactionDate,
        categoryId: verifiedCategoryId,
        note: note ? String(note).trim().slice(0, 255) : null,
        shares: sharesToInsert,
    });

    if (logMyShareToExpenses && resolvedMyShare > 0) {
        await addExpense(userId, {
            categoryId: verifiedCategoryId,
            accountId: verifiedAccountId,
            amount: resolvedMyShare,
            note: `${String(title).trim()} (My Split Share)`.slice(0, 255),
            expenseDate: transactionDate,
        });
    }

    return {
        success: true,
        id: billResult.id,
    };
};

const removeSplitBill = async (id, userId) => {
    const result = await deleteSplitBill(id, userId);
    if (result.affectedRows === 0) {
        throw createHttpError("Split record not found", 404);
    }
    return {
        success: true,
        message: "Split record deleted successfully",
    };
};

const recordSettlement = async (userId, data) => {
    const contactId = Number(data.contactId);
    const contact = await getContactById(contactId, userId);
    if (!contact) {
        throw createHttpError("Contact not found", 404);
    }

    const verifiedAccountId = await assertAccountOwnership(data.accountId, userId);

    const res = await createSettlement({
        userId,
        contactId,
        direction: String(data.direction).toLowerCase(),
        amount: Number(data.amount),
        settlementDate: data.settlementDate,
        accountId: verifiedAccountId,
        note: data.note ? String(data.note).trim() : null,
    });

    return {
        success: true,
        id: res.insertId,
    };
};

const removeSettlement = async (id, userId) => {
    const result = await deleteSettlement(id, userId);
    if (result.affectedRows === 0) {
        throw createHttpError("Settlement record not found", 404);
    }
    return {
        success: true,
        message: "Settlement removed",
    };
};

const recordContactReminder = async (id, userId) => {
    const result = await markContactReminded(id, userId);
    if (result.affectedRows === 0) {
        throw createHttpError("Contact not found", 404);
    }
    const updated = await getContactById(id, userId);
    return {
        success: true,
        message: "Reminder timestamp recorded",
        data: {
            id: updated?.id || Number(id),
            last_reminded_at: updated?.last_reminded_at || new Date().toISOString(),
        },
    };
};

module.exports = {
    fetchSplitsOverview,
    addContact,
    editContact,
    removeContact,
    addSplitBill,
    removeSplitBill,
    recordSettlement,
    removeSettlement,
    recordContactReminder,
};
