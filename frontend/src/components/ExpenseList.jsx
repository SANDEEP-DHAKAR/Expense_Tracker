import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpDown,
  Check,
  FileText,
  Paperclip,
  Pencil,
  ReceiptText,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Tag,
  Trash2,
  X,
} from "lucide-react";

import toast from "react-hot-toast";

import {
  bulkDeleteExpenses,
  deleteExpense,
  exportExpenses,
  updateExpense,
} from "../api/expenses";

import ReceiptModal from "./ReceiptModal";

import { controlClass } from "./ui/Primitives";

import {
  formatCurrency,
  formatDate,
  formatInputDate,
} from "../utils/format";
import { printExpenseStatementPdf } from "../utils/exportPdf";

const SORT_OPTIONS = [
  { value: "date_desc", label: "Newest First", sortBy: "expense_date", order: "desc" },
  { value: "date_asc", label: "Oldest First", sortBy: "expense_date", order: "asc" },
  { value: "amount_desc", label: "Highest Amount", sortBy: "amount", order: "desc" },
  { value: "amount_asc", label: "Lowest Amount", sortBy: "amount", order: "asc" },
];

export default function ExpenseList({
  expenses = [],
  categories = [],
  accounts = [],
  refresh,
}) {
  const [editingId, setEditingId] = useState(null);

  const [editData, setEditData] = useState({
    note: "",
    amount: "",
    expenseDate: "",
    categoryId: "",
    accountId: "",
  });

  const [loading, setLoading] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);

  // Filters & sorting
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [accountFilter, setAccountFilter] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [sortOption, setSortOption] = useState("date_desc");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Multi-select
  const [selectedIds, setSelectedIds] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [receiptExpenseId, setReceiptExpenseId] = useState(null);

  const activeReceiptExpense = useMemo(
    () => expenses.find((item) => item.id === receiptExpenseId) || null,
    [expenses, receiptExpenseId]
  );

  const itemsPerPage = 8;

  // Reset page & selection on filter change
  useEffect(() => {
    setCurrentPage(1);
    setSelectedIds([]);
  }, [search, categoryFilter, accountFilter, startDate, endDate, minAmount, maxAmount, sortOption]);

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this expense?")) return;

    try {
      await deleteExpense(id);
      setSelectedIds((prev) => prev.filter((item) => item !== id));
      toast.success("Expense deleted");
      await refresh?.();
    } catch (err) {
      console.error("DELETE EXPENSE ERROR:", err);
      toast.error(
        err?.response?.data?.message || "Delete failed"
      );
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (
      !window.confirm(
        `Delete ${selectedIds.length} selected expense${selectedIds.length > 1 ? "s" : ""}?`
      )
    ) {
      return;
    }

    try {
      setBulkDeleting(true);
      const res = await bulkDeleteExpenses(selectedIds);
      const count = res?.data?.deletedCount ?? selectedIds.length;
      setSelectedIds([]);
      toast.success(`${count} expense(s) deleted`);
      await refresh?.();
    } catch (err) {
      console.error("BULK DELETE ERROR:", err);
      toast.error(
        err?.response?.data?.message || "Bulk delete failed"
      );
    } finally {
      setBulkDeleting(false);
    }
  };

  const startEdit = (expense) => {
    setEditingId(expense.id);
    setEditData({
      note: expense.note || expense.description || "",
      amount:
        expense.amount !== undefined ? String(expense.amount) : "",
      expenseDate: formatInputDate(expense.expense_date),
      categoryId:
        expense.category_id || expense.categoryId || "",
      accountId:
        expense.account_id ? String(expense.account_id) : "",
    });
  };

  const handleChange = (field, value) => {
    setEditData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleUpdate = async () => {
    const amount = Number(editData.amount);

    if (Number.isNaN(amount) || amount <= 0) {
      toast.error("Valid amount is required");
      return;
    }

    if (!editData.expenseDate) {
      toast.error("Expense date is required");
      return;
    }

    try {
      setLoading(true);

      await updateExpense(editingId, {
        note: editData.note?.trim() || null,
        amount,
        expenseDate: editData.expenseDate,
        accountId: editData.accountId ? Number(editData.accountId) : null,
        ...(editData.categoryId
          ? { categoryId: Number(editData.categoryId) }
          : {}),
      });

      setEditingId(null);
      setEditData({
        note: "",
        amount: "",
        expenseDate: "",
        categoryId: "",
        accountId: "",
      });

      toast.success("Expense updated");
      await refresh?.();
    } catch (err) {
      console.error("UPDATE EXPENSE ERROR:", err?.response?.data || err);
      toast.error(
        err?.response?.data?.message || "Update failed"
      );
    } finally {
      setLoading(false);
    }
  };

  const applyDatePreset = (preset) => {
    const now = new Date();
    const toIso = (d) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate()
      ).padStart(2, "0")}`;

    if (preset === "all") {
      setStartDate("");
      setEndDate("");
      return;
    }
    if (preset === "this_month") {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      setStartDate(toIso(start));
      setEndDate(toIso(now));
      return;
    }
    if (preset === "last_7") {
      const start = new Date(now);
      start.setDate(now.getDate() - 6);
      setStartDate(toIso(start));
      setEndDate(toIso(now));
      return;
    }
    if (preset === "last_30") {
      const start = new Date(now);
      start.setDate(now.getDate() - 29);
      setStartDate(toIso(start));
      setEndDate(toIso(now));
    }
  };

  // Filtered + sorted expenses
  const filteredExpenses = useMemo(() => {
    const minVal = minAmount !== "" ? Number(minAmount) : null;
    const maxVal = maxAmount !== "" ? Number(maxAmount) : null;

    const list = (expenses || [])
      .filter((expense) => expense && expense.id)
      .filter((expense) => {
        const note = (expense.note || expense.description || "").toLowerCase();
        const categoryName = (
          expense.category_name ||
          expense.category ||
          ""
        ).toLowerCase();
        const accountName = (expense.account_name || "").toLowerCase();
        const searchLower = search.trim().toLowerCase();

        const matchSearch =
          !searchLower ||
          note.includes(searchLower) ||
          categoryName.includes(searchLower) ||
          accountName.includes(searchLower) ||
          String(expense.amount || "").includes(searchLower);

        const matchCategory =
          !categoryFilter ||
          String(expense.category_id) === String(categoryFilter);

        const matchAccount =
          !accountFilter ||
          String(expense.account_id) === String(accountFilter);

        const expenseFormattedDate = formatInputDate(expense.expense_date);
        const matchStart = !startDate || expenseFormattedDate >= startDate;
        const matchEnd = !endDate || expenseFormattedDate <= endDate;

        const amt = Number(expense.amount || 0);
        const matchMin = minVal === null || Number.isNaN(minVal) || amt >= minVal;
        const matchMax = maxVal === null || Number.isNaN(maxVal) || amt <= maxVal;

        return (
          matchSearch &&
          matchCategory &&
          matchAccount &&
          matchStart &&
          matchEnd &&
          matchMin &&
          matchMax
        );
      });

    return [...list].sort((a, b) => {
      if (sortOption === "amount_desc") {
        return Number(b.amount || 0) - Number(a.amount || 0);
      }
      if (sortOption === "amount_asc") {
        return Number(a.amount || 0) - Number(b.amount || 0);
      }
      const dateA = formatInputDate(a.expense_date);
      const dateB = formatInputDate(b.expense_date);
      if (sortOption === "date_asc") {
        return dateA.localeCompare(dateB) || Number(a.id) - Number(b.id);
      }
      return dateB.localeCompare(dateA) || Number(b.id) - Number(a.id);
    });
  }, [
    expenses,
    search,
    categoryFilter,
    accountFilter,
    startDate,
    endDate,
    minAmount,
    maxAmount,
    sortOption,
  ]);

  const totalFilteredAmount = useMemo(() => {
    return filteredExpenses.reduce(
      (sum, exp) => sum + Number(exp.amount || 0),
      0
    );
  }, [filteredExpenses]);

  const selectedAmount = useMemo(() => {
    const idSet = new Set(selectedIds);
    return filteredExpenses
      .filter((e) => idSet.has(e.id))
      .reduce((sum, exp) => sum + Number(exp.amount || 0), 0);
  }, [filteredExpenses, selectedIds]);

  const totalPages = Math.max(
    Math.ceil(filteredExpenses.length / itemsPerPage),
    1
  );

  const paginatedExpenses = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredExpenses.slice(start, start + itemsPerPage);
  }, [filteredExpenses, currentPage]);

  const pageIds = useMemo(
    () => paginatedExpenses.map((e) => e.id),
    [paginatedExpenses]
  );

  const allPageSelected =
    pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectPage = () => {
    if (allPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const selectAllFiltered = () => {
    setSelectedIds(filteredExpenses.map((e) => e.id));
  };

  const advancedFilterCount = [startDate, endDate, minAmount, maxAmount].filter(
    Boolean
  ).length;

  const hasActiveFilters = Boolean(
    search || categoryFilter || accountFilter || advancedFilterCount > 0
  );

  const clearFilters = () => {
    setSearch("");
    setCategoryFilter("");
    setAccountFilter("");
    setStartDate("");
    setEndDate("");
    setMinAmount("");
    setMaxAmount("");
    setSortOption("date_desc");
  };

  const activeSortMeta =
    SORT_OPTIONS.find((opt) => opt.value === sortOption) || SORT_OPTIONS[0];

  const handleExportCsv = async () => {
    if (filteredExpenses.length === 0) return;

    try {
      setExportingCsv(true);
      const res = await exportExpenses({
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(categoryFilter ? { categoryId: categoryFilter } : {}),
        ...(accountFilter ? { accountId: accountFilter } : {}),
        ...(startDate ? { startDate } : {}),
        ...(endDate ? { endDate } : {}),
        ...(minAmount !== "" ? { minAmount } : {}),
        ...(maxAmount !== "" ? { maxAmount } : {}),
        sortBy: activeSortMeta.sortBy,
        order: activeSortMeta.order,
      });

      const blob = new Blob([res.data], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "expenses-export.csv");
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Expenses exported to CSV");
    } catch (err) {
      console.error("EXPORT CSV ERROR:", err);
      toast.error(err?.response?.data?.message || "Failed to export CSV");
    } finally {
      setExportingCsv(false);
    }
  };

  const handleExportPdf = () => {
    if (filteredExpenses.length === 0) return;

    const selectedCategoryName = categories.find(
      (c) => String(c.id) === String(categoryFilter)
    )?.name;

    const filterParts = [];
    if (selectedCategoryName) filterParts.push(`Category: ${selectedCategoryName}`);
    if (startDate || endDate) {
      filterParts.push(`Dates: ${startDate || "Start"} to ${endDate || "Today"}`);
    }
    if (minAmount || maxAmount) {
      filterParts.push(`Amount: ${minAmount || 0} - ${maxAmount || "Any"}`);
    }
    if (search.trim()) filterParts.push(`Search: "${search.trim()}"`);

    try {
      printExpenseStatementPdf({
        expenses: filteredExpenses,
        totalAmount: totalFilteredAmount,
        filterSummary: filterParts.length
          ? filterParts.join(" • ")
          : "All Recorded Expenses",
      });
    } catch (err) {
      console.error("EXPORT PDF ERROR:", err);
      toast.error("Unable to generate PDF statement");
    }
  };

  return (
    <>
    <section className="overflow-hidden rounded-[30px] border border-emerald-100/70 bg-white/80 shadow-[0_20px_80px_rgba(16,185,129,0.08)] backdrop-blur-2xl dark:border-emerald-900/30 dark:bg-slate-950/70">
      {/* HEADER */}
      <div className="border-b border-emerald-100/60 bg-gradient-to-r from-emerald-50/80 via-emerald-50/40 to-transparent p-5 sm:p-6 dark:border-emerald-900/20 dark:from-emerald-950/20">
        <div className="flex flex-col gap-4">
          {/* TOP ROW: TITLE + EXPORT BUTTONS */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-green-700 text-white shadow-lg shadow-emerald-500/30">
                <ReceiptText size={24} />
              </div>

              <div>
                <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                  Expense History
                </h2>

                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
                  {filteredExpenses.length}{" "}
                  {filteredExpenses.length === 1 ? "transaction" : "transactions"}
                  {" • "}
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    Total: {formatCurrency(totalFilteredAmount)}
                  </span>
                </p>
              </div>
            </div>

            {/* EXPORT ACTIONS */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={exportingCsv || filteredExpenses.length === 0}
                className="inline-flex h-10 items-center gap-1.5 rounded-2xl border border-emerald-200/80 bg-white/90 px-3.5 text-xs font-semibold text-emerald-700 shadow-sm transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-emerald-900/40 dark:bg-slate-900/80 dark:text-emerald-300 dark:hover:bg-slate-800 sm:text-sm"
              >
                <ArrowDownToLine size={15} />
                <span>{exportingCsv ? "Exporting..." : "Export CSV"}</span>
              </button>

              <button
                type="button"
                onClick={handleExportPdf}
                disabled={filteredExpenses.length === 0}
                className="inline-flex h-10 items-center gap-1.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-green-700 px-3.5 text-xs font-semibold text-white shadow-md shadow-emerald-500/20 transition hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
              >
                <FileText size={15} />
                <span>PDF Statement</span>
              </button>
            </div>
          </div>

          {/* PRIMARY FILTER BAR */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search Input */}
            <div className="relative min-w-[180px] flex-1 sm:min-w-[220px]">
              <Search
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-emerald-500"
              />
              <input
                type="text"
                value={search}
                placeholder="Search note, category, or amount..."
                onChange={(e) => setSearch(e.target.value)}
                className={`h-10 w-full rounded-2xl border-emerald-200/70 bg-white/90 pl-9 pr-3 text-xs shadow-sm backdrop-blur dark:border-emerald-900/30 dark:bg-slate-900/80 sm:text-sm ${controlClass}`}
              />
            </div>

            {/* Category Dropdown Filter */}
            {categories.length > 0 && (
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className={`h-10 min-w-[140px] rounded-2xl border-emerald-200/70 bg-white/90 px-3 text-xs shadow-sm backdrop-blur dark:border-emerald-900/30 dark:bg-slate-900/80 sm:text-sm ${controlClass}`}
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={String(cat.id)}>
                    {cat.name}
                  </option>
                ))}
              </select>
            )}

            {/* Account Dropdown Filter */}
            {accounts.length > 0 && (
              <select
                value={accountFilter}
                onChange={(e) => setAccountFilter(e.target.value)}
                className={`h-10 min-w-[135px] rounded-2xl border-emerald-200/70 bg-white/90 px-3 text-xs shadow-sm backdrop-blur dark:border-emerald-900/30 dark:bg-slate-900/80 sm:text-sm ${controlClass}`}
              >
                <option value="">All Wallets</option>
                {accounts.map((acc) => (
                  <option key={acc.id} value={String(acc.id)}>
                    {acc.name}
                  </option>
                ))}
              </select>
            )}

            {/* Sort Dropdown */}
            <div className="relative flex items-center">
              <ArrowUpDown
                size={14}
                className="pointer-events-none absolute left-3 text-emerald-600 dark:text-emerald-400"
              />
              <select
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value)}
                className={`h-10 rounded-2xl border-emerald-200/70 bg-white/90 pl-8 pr-3 text-xs font-medium shadow-sm backdrop-blur dark:border-emerald-900/30 dark:bg-slate-900/80 sm:text-sm ${controlClass}`}
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Advanced Filters Toggle */}
            <button
              type="button"
              onClick={() => setShowAdvancedFilters((prev) => !prev)}
              className={`inline-flex h-10 items-center gap-1.5 rounded-2xl border px-3.5 text-xs font-semibold shadow-sm transition sm:text-sm ${
                showAdvancedFilters || advancedFilterCount > 0
                  ? "border-emerald-400 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                  : "border-emerald-200/70 bg-white/90 text-slate-700 hover:bg-emerald-50/60 dark:border-emerald-900/30 dark:bg-slate-900/80 dark:text-slate-300"
              }`}
            >
              <SlidersHorizontal size={14} />
              <span>Filters</span>
              {advancedFilterCount > 0 && (
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-emerald-600 px-1.5 text-[11px] font-bold text-white">
                  {advancedFilterCount}
                </span>
              )}
            </button>

            {/* Reset Filter Button */}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex h-10 items-center gap-1.5 rounded-2xl border border-rose-200/80 bg-rose-50/90 px-3 text-xs font-semibold text-rose-700 shadow-sm transition hover:bg-rose-100 dark:border-rose-900/40 dark:bg-rose-950/40 dark:text-rose-300 sm:text-sm"
              >
                <RotateCcw size={13} />
                Reset
              </button>
            )}
          </div>

          {/* COLLAPSIBLE ADVANCED FILTERS */}
          {showAdvancedFilters && (
            <div className="rounded-2xl border border-emerald-200/60 bg-white/75 p-4 shadow-sm backdrop-blur dark:border-emerald-900/30 dark:bg-slate-900/70">
              <div className="mb-3 flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Quick Range:
                </span>
                {[
                  { id: "this_month", label: "This Month" },
                  { id: "last_7", label: "Last 7 Days" },
                  { id: "last_30", label: "Last 30 Days" },
                  { id: "all", label: "All Time" },
                ].map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyDatePreset(preset.id)}
                    className="rounded-xl border border-emerald-200/70 bg-emerald-50/60 px-2.5 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-900/40 dark:bg-emerald-950/40 dark:text-emerald-300"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    From Date
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className={`h-10 w-full rounded-xl ${controlClass}`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    To Date
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className={`h-10 w-full rounded-xl ${controlClass}`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Min Amount (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 100"
                    value={minAmount}
                    onChange={(e) => setMinAmount(e.target.value)}
                    className={`h-10 w-full rounded-xl ${controlClass}`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Max Amount (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 5000"
                    value={maxAmount}
                    onChange={(e) => setMaxAmount(e.target.value)}
                    className={`h-10 w-full rounded-xl ${controlClass}`}
                  />
                </div>
              </div>
            </div>
          )}

          {/* BULK SELECTION ACTION BAR */}
          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200/80 bg-rose-50/90 px-4 py-3 text-xs shadow-sm dark:border-rose-900/40 dark:bg-rose-950/30 sm:text-sm">
              <div className="flex flex-wrap items-center gap-2 font-semibold text-slate-800 dark:text-slate-200">
                <span className="inline-flex items-center rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-bold text-white">
                  {selectedIds.length} selected
                </span>
                <span>
                  Selected Total:{" "}
                  <strong className="text-rose-700 dark:text-rose-300">
                    {formatCurrency(selectedAmount)}
                  </strong>
                </span>
                {selectedIds.length < filteredExpenses.length && (
                  <button
                    type="button"
                    onClick={selectAllFiltered}
                    className="ml-1 text-xs font-bold text-emerald-700 underline hover:text-emerald-800 dark:text-emerald-300"
                  >
                    Select all {filteredExpenses.length} matching
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  Clear
                </button>
                <button
                  type="button"
                  disabled={bulkDeleting}
                  onClick={handleBulkDelete}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-60"
                >
                  <Trash2 size={14} />
                  {bulkDeleting
                    ? "Deleting..."
                    : `Delete (${selectedIds.length})`}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* BODY CONTENT */}
      {paginatedExpenses.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-emerald-500/15 to-green-600/15 text-emerald-600 shadow-lg shadow-emerald-500/10 dark:text-emerald-400">
            <ReceiptText size={32} />
          </div>

          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            {hasActiveFilters ? "No matching expenses" : "No expenses yet"}
          </h3>

          <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            {hasActiveFilters
              ? "Try adjusting or clearing your search, date range, or amount filters."
              : "Transactions will appear here once you start adding expenses."}
          </p>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
            >
              <RotateCcw size={13} />
              Clear all filters
            </button>
          )}
        </div>
      ) : (
        <>
          {/* DESKTOP / TABLET TABLE VIEW */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b border-emerald-100/60 bg-emerald-50/50 text-xs font-bold uppercase tracking-[0.14em] text-emerald-800 dark:border-emerald-900/20 dark:bg-emerald-950/20 dark:text-emerald-300">
                <tr>
                  <th className="w-12 py-4 pl-6 pr-2">
                    <input
                      type="checkbox"
                      checked={allPageSelected}
                      onChange={toggleSelectPage}
                      aria-label="Select all expenses on page"
                      className="h-4 w-4 cursor-pointer rounded border-emerald-300 text-emerald-600 accent-emerald-600"
                    />
                  </th>
                  <th className="px-4 py-4">Expense</th>
                  <th className="px-4 py-4">Category</th>
                  <th className="px-4 py-4">Date</th>
                  <th className="px-4 py-4 text-right">Amount</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-emerald-100/60 dark:divide-emerald-900/20">
                {paginatedExpenses.map((expense) => {
                  const isEditing = editingId === expense.id;
                  const isSelected = selectedIds.includes(expense.id);

                  if (isEditing) {
                    return (
                      <tr
                        key={expense.id}
                        className="bg-emerald-50/40 dark:bg-emerald-950/30"
                      >
                        <td className="py-4 pl-6 pr-2" />
                        {/* EDIT NOTE */}
                        <td className="px-4 py-4">
                          <input
                            type="text"
                            placeholder="Expense note"
                            value={editData.note}
                            onChange={(e) =>
                              handleChange("note", e.target.value)
                            }
                            className={`w-full rounded-xl border-emerald-200 bg-white px-3 py-2 text-sm dark:border-emerald-900/40 dark:bg-slate-900 ${controlClass}`}
                          />
                        </td>

                        {/* EDIT CATEGORY & ACCOUNT */}
                        <td className="px-4 py-4">
                          <div className="space-y-1.5">
                            <select
                              value={editData.categoryId}
                              onChange={(e) =>
                                handleChange("categoryId", e.target.value)
                              }
                              className={`w-full rounded-xl border-emerald-200 bg-white px-3 py-2 text-sm dark:border-emerald-900/40 dark:bg-slate-900 ${controlClass}`}
                            >
                              <option value="">Select Category</option>
                              {categories.map((cat) => (
                                <option key={cat.id} value={cat.id}>
                                  {cat.name}
                                </option>
                              ))}
                            </select>
                            {accounts.length > 0 && (
                              <select
                                value={editData.accountId}
                                onChange={(e) =>
                                  handleChange("accountId", e.target.value)
                                }
                                className={`w-full rounded-xl border-emerald-200 bg-white px-3 py-1.5 text-xs dark:border-emerald-900/40 dark:bg-slate-900 ${controlClass}`}
                              >
                                <option value="">No Wallet</option>
                                {accounts.map((acc) => (
                                  <option key={acc.id} value={String(acc.id)}>
                                    {acc.name}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        </td>

                        {/* EDIT DATE */}
                        <td className="px-4 py-4">
                          <input
                            type="date"
                            value={editData.expenseDate}
                            onChange={(e) =>
                              handleChange("expenseDate", e.target.value)
                            }
                            className={`w-full rounded-xl border-emerald-200 bg-white px-3 py-2 text-sm dark:border-emerald-900/40 dark:bg-slate-900 ${controlClass}`}
                          />
                        </td>

                        {/* EDIT AMOUNT */}
                        <td className="px-4 py-4 text-right">
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            placeholder="Amount"
                            value={editData.amount}
                            onChange={(e) =>
                              handleChange("amount", e.target.value)
                            }
                            className={`w-28 rounded-xl border-emerald-200 bg-white px-3 py-2 text-right text-sm dark:border-emerald-900/40 dark:bg-slate-900 ${controlClass}`}
                          />
                        </td>

                        {/* EDIT ACTIONS */}
                        <td className="px-6 py-4 text-right">
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              disabled={loading}
                              onClick={handleUpdate}
                              title="Save changes"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 text-white shadow-md shadow-emerald-500/20 transition hover:scale-105 disabled:opacity-60"
                            >
                              <Check size={16} />
                            </button>

                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              title="Cancel"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                            >
                              <X size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr
                      key={expense.id}
                      className={`group transition-colors duration-150 ${
                        isSelected
                          ? "bg-emerald-50/70 dark:bg-emerald-950/25"
                          : "hover:bg-emerald-50/50 dark:hover:bg-emerald-950/10"
                      }`}
                    >
                      <td className="py-4 pl-6 pr-2">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectOne(expense.id)}
                          aria-label={`Select expense ${expense.note || expense.id}`}
                          className="h-4 w-4 cursor-pointer rounded border-emerald-300 text-emerald-600 accent-emerald-600"
                        />
                      </td>

                      {/* EXPENSE NOTE */}
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3.5">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/15 to-green-600/15 text-emerald-700 dark:text-emerald-300">
                            <ReceiptText size={18} />
                          </div>

                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-white">
                              {expense.note ||
                                expense.description ||
                                "No note"}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* CATEGORY */}
                      <td className="px-4 py-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/60 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-900/30 dark:bg-emerald-950/40 dark:text-emerald-300">
                            <Tag size={11} />
                            {expense.category_name ||
                              expense.category ||
                              "Uncategorized"}
                          </span>
                          {expense.account_name && (
                            <span className="inline-flex items-center rounded-full border border-cyan-200/70 bg-cyan-50 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-700 dark:border-cyan-900/40 dark:bg-cyan-950/40 dark:text-cyan-300">
                              {expense.account_name}
                            </span>
                          )}
                          {expense.receipt_id && (
                            <button
                              type="button"
                              onClick={() => setReceiptExpenseId(expense.id)}
                              className="inline-flex items-center gap-1 rounded-full border border-violet-200/80 bg-violet-50 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700 transition hover:bg-violet-100 dark:border-violet-900/40 dark:bg-violet-950/40 dark:text-violet-300"
                            >
                              <Paperclip size={10} />
                              {expense.receipt_mime === "application/pdf" ? "PDF" : "Bill"}
                            </button>
                          )}
                        </div>
                      </td>

                      {/* DATE */}
                      <td className="px-4 py-4 text-sm font-medium text-slate-500 dark:text-slate-400">
                        {formatDate(expense.expense_date)}
                      </td>

                      {/* AMOUNT */}
                      <td className="px-4 py-4 text-right">
                        <span className="inline-flex items-center rounded-full bg-emerald-100/90 px-3.5 py-1.5 text-sm font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                          {formatCurrency(expense.amount)}
                        </span>
                      </td>

                      {/* ACTIONS */}
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setReceiptExpenseId(expense.id)}
                            title={
                              expense.receipt_id
                                ? "View / manage bill receipt"
                                : "Attach bill / receipt"
                            }
                            className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border shadow-sm transition hover:scale-105 ${
                              expense.receipt_id
                                ? "border-violet-300 bg-violet-50 text-violet-700 hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-300"
                                : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-violet-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
                            }`}
                          >
                            <Paperclip size={15} />
                          </button>

                          <button
                            type="button"
                            onClick={() => startEdit(expense)}
                            title="Edit expense"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-200/80 bg-white text-emerald-700 shadow-sm transition hover:scale-105 hover:bg-emerald-50 dark:border-emerald-900/30 dark:bg-slate-900 dark:text-emerald-300"
                          >
                            <Pencil size={15} />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDelete(expense.id)}
                            title="Delete expense"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700 shadow-sm transition hover:scale-105 hover:bg-rose-100 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* MOBILE CARD VIEW */}
          <div className="space-y-3 p-4 md:hidden">
            {paginatedExpenses.map((expense) => {
              const isEditing = editingId === expense.id;
              const isSelected = selectedIds.includes(expense.id);

              if (isEditing) {
                return (
                  <div
                    key={expense.id}
                    className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900/40 dark:bg-emerald-950/30"
                  >
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Note
                      </label>
                      <input
                        type="text"
                        value={editData.note}
                        onChange={(e) =>
                          handleChange("note", e.target.value)
                        }
                        className={`w-full rounded-xl bg-white px-3 py-2 text-sm dark:bg-slate-900 ${controlClass}`}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Amount
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={editData.amount}
                          onChange={(e) =>
                            handleChange("amount", e.target.value)
                          }
                          className={`w-full rounded-xl bg-white px-3 py-2 text-sm dark:bg-slate-900 ${controlClass}`}
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Date
                        </label>
                        <input
                          type="date"
                          value={editData.expenseDate}
                          onChange={(e) =>
                            handleChange("expenseDate", e.target.value)
                          }
                          className={`w-full rounded-xl bg-white px-3 py-2 text-sm dark:bg-slate-900 ${controlClass}`}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Category
                      </label>
                      <select
                        value={editData.categoryId}
                        onChange={(e) =>
                          handleChange("categoryId", e.target.value)
                        }
                        className={`w-full rounded-xl bg-white px-3 py-2 text-sm dark:bg-slate-900 ${controlClass}`}
                      >
                        <option value="">Select Category</option>
                        {categories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {accounts.length > 0 && (
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Payment Account
                        </label>
                        <select
                          value={editData.accountId}
                          onChange={(e) =>
                            handleChange("accountId", e.target.value)
                          }
                          className={`w-full rounded-xl bg-white px-3 py-2 text-sm dark:bg-slate-900 ${controlClass}`}
                        >
                          <option value="">No Wallet</option>
                          {accounts.map((acc) => (
                            <option key={acc.id} value={String(acc.id)}>
                              {acc.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={handleUpdate}
                        className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={expense.id}
                  className={`rounded-2xl border p-4 shadow-sm transition ${
                    isSelected
                      ? "border-emerald-400 bg-emerald-50/70 dark:border-emerald-700 dark:bg-emerald-950/30"
                      : "border-emerald-100/80 bg-white/90 dark:border-emerald-900/30 dark:bg-slate-900/80"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectOne(expense.id)}
                        aria-label={`Select expense ${expense.note || expense.id}`}
                        className="mt-1 h-4 w-4 shrink-0 cursor-pointer rounded border-emerald-300 text-emerald-600 accent-emerald-600"
                      />
                      <div className="min-w-0">
                        <h4 className="font-bold text-slate-900 dark:text-white">
                          {expense.note ||
                            expense.description ||
                            "No note"}
                        </h4>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                            {expense.category_name ||
                              expense.category ||
                              "Uncategorized"}
                          </span>
                          {expense.account_name && (
                            <span className="inline-flex items-center rounded-md bg-cyan-50 px-2 py-0.5 font-medium text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-300">
                              {expense.account_name}
                            </span>
                          )}
                          {expense.receipt_id && (
                            <button
                              type="button"
                              onClick={() => setReceiptExpenseId(expense.id)}
                              className="inline-flex items-center gap-1 rounded-md bg-violet-50 px-2 py-0.5 font-medium text-violet-700 dark:bg-violet-950/40 dark:text-violet-300"
                            >
                              <Paperclip size={10} />
                              {expense.receipt_mime === "application/pdf" ? "PDF Bill" : "Bill"}
                            </button>
                          )}
                          <span>•</span>
                          <span>{formatDate(expense.expense_date)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <span className="inline-block rounded-full bg-emerald-100 px-3 py-1 text-sm font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                        {formatCurrency(expense.amount)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setReceiptExpenseId(expense.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        expense.receipt_id
                          ? "border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100 dark:border-violet-900/40 dark:bg-violet-950/40 dark:text-violet-300"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                      }`}
                    >
                      <Paperclip size={13} />
                      {expense.receipt_id ? "View Bill" : "Attach Bill"}
                    </button>

                    <button
                      type="button"
                      onClick={() => startEdit(expense)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900/40 dark:bg-slate-900 dark:text-emerald-300"
                    >
                      <Pencil size={13} />
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(expense.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/40 dark:bg-rose-950/40 dark:text-rose-300"
                    >
                      <Trash2 size={13} />
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* PAGINATION */}
      {filteredExpenses.length > itemsPerPage && (
        <div className="flex flex-col items-center justify-between gap-3 border-t border-emerald-100/60 p-5 sm:flex-row dark:border-emerald-900/20">
          <span className="text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
            Showing {(currentPage - 1) * itemsPerPage + 1} to{" "}
            {Math.min(currentPage * itemsPerPage, filteredExpenses.length)} of{" "}
            {filteredExpenses.length} entries
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() =>
                setCurrentPage((page) => Math.max(page - 1, 1))
              }
              className="rounded-xl border border-emerald-200 bg-white px-4 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-emerald-900/30 dark:bg-slate-900 dark:text-emerald-300 sm:text-sm"
            >
              Previous
            </button>

            <span className="px-2 text-xs font-medium text-slate-600 dark:text-slate-300 sm:text-sm">
              Page {currentPage} of {totalPages}
            </span>

            <button
              type="button"
              disabled={currentPage === totalPages}
              onClick={() =>
                setCurrentPage((page) => Math.min(page + 1, totalPages))
              }
              className="rounded-xl bg-gradient-to-r from-emerald-500 to-green-700 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-emerald-500/20 transition hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-40 sm:text-sm"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </section>

    {activeReceiptExpense && (
      <ReceiptModal
        expense={activeReceiptExpense}
        onClose={() => setReceiptExpenseId(null)}
        onUpdated={refresh}
      />
    )}
    </>
  );
}
