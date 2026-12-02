const {
    addIncome,
    fetchIncomes,
    fetchIncomeSummary,
    exportIncomes: exportIncomesService,
    editIncome,
    removeIncome,
} = require("../services/incomeService");

const create = async (req, res) => {
    try {
        const result = await addIncome(req.user.id, req.body);
        return res.status(201).json({
            success: true,
            message: "Income added successfully",
            data: result,
        });
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const getAll = async (req, res) => {
    try {
        const result = await fetchIncomes(req.user.id, req.query);
        return res.status(200).json({
            success: true,
            ...result,
        });
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const getSummary = async (req, res) => {
    try {
        const summary = await fetchIncomeSummary(req.user.id);
        return res.status(200).json({
            success: true,
            data: summary,
        });
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const formatDateCell = (val) => {
    if (!val) return "";
    if (typeof val === "string") return val.slice(0, 10);
    if (val instanceof Date && !Number.isNaN(val.getTime())) {
        const y = val.getFullYear();
        const m = String(val.getMonth() + 1).padStart(2, "0");
        const d = String(val.getDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
    }
    return String(val).slice(0, 10);
};

const formatCsvCell = (val) => {
    let str = String(val ?? "");
    if (/^[=+\-@\t\r]/.test(str)) {
        str = `'${str}`;
    }
    return `"${str.replace(/"/g, '""')}"`;
};

const exportIncomes = async (req, res) => {
    try {
        const data = await exportIncomesService(req.user.id, req.query);

        const header = [
            "Income ID",
            "Source",
            "Account",
            "Amount",
            "Note",
            "Income Date",
            "Created At",
        ];

        const rows = data.map((row) => [
            row.id,
            row.source || "",
            row.account_name || "",
            row.amount,
            row.note || "",
            formatDateCell(row.income_date),
            row.created_at ? new Date(row.created_at).toISOString() : "",
        ]);

        const csv = [header, ...rows]
            .map((line) => line.map(formatCsvCell).join(","))
            .join("\n");

        res.setHeader("Content-Type", "text/csv");
        res.setHeader("Content-Disposition", 'attachment; filename="incomes-export.csv"');
        return res.send(csv);
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const edit = async (req, res) => {
    try {
        const result = await editIncome(req.params.id, req.user.id, req.body);
        return res.status(200).json({
            success: true,
            message: "Income updated successfully",
            data: result,
        });
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

const remove = async (req, res) => {
    try {
        const result = await removeIncome(req.params.id, req.user.id);
        return res.status(200).json(result);
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message,
        });
    }
};

module.exports = {
    create,
    getAll,
    getSummary,
    exportIncomes,
    edit,
    remove,
};
