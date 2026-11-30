import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDownToLine,
  Banknote,
  Briefcase,
  Calendar,
  Check,
  Coins,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import toast from "react-hot-toast";

import AppShell from "../components/AppShell";
import {
  PageHeader,
  controlClass,
  secondaryButtonClass,
} from "../components/ui/Primitives";
import { PanelSkeleton } from "../components/ui/Skeleton";
import { getAccounts } from "../api/accounts";
import {
  addIncome,
  deleteIncome,
  exportIncomes,
  getIncomes,
  getIncomeSummary,
  updateIncome,
} from "../api/incomes";
import { formatCurrency, formatDate, formatInputDate } from "../utils/format";

const INCOME_SOURCES = [
  "Salary",
  "Freelance",
  "Business",
  "Investment",
  "Bonus",
  "Rental",
  "Gift",
  "Other",
];

const SOURCE_BADGE_MAP = {
  Salary: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
  Freelance: "bg-cyan-100 text-cyan-700 dark:bg-cyan-950/50 dark:text-cyan-300",
  Business: "bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300",
  Investment: "bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300",
  Bonus: "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
  Rental: "bg-teal-100 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300",
  Gift: "bg-pink-100 text-pink-700 dark:bg-pink-950/50 dark:text-pink-300",
  Other: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
};

export default function Incomes() {
  const [incomes, setIncomes] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [summary, setSummary] = useState({
    total_income: 0,
    monthly_income: 0,
    total_count: 0,
    by_source: [],
  });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Add form state
  const [source, setSource] = useState("Salary");
  const [customSource, setCustomSource] = useState("");
  const [accountId, setAccountId] = useState("");
  const [amount, setAmount] = useState("");
  const [incomeDate, setIncomeDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [note, setNote] = useState("");

  // Filters & pagination
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [accountFilter, setAccountFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Inline edit state
  const [editingId, setEditingId] = useState(null);
  const [editData, setEditData] = useState({
    source: "",
    accountId: "",
    amount: "",
    incomeDate: "",
    note: "",
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [listRes, summaryRes, accountsRes] = await Promise.all([
        getIncomes({ limit: 1000 }),
        getIncomeSummary(),
        getAccounts().catch(() => ({ data: { data: { accounts: [] } } })),
      ]);
      setIncomes(listRes?.data?.data || []);
      setAccounts(accountsRes?.data?.data?.accounts || []);
      setSummary(
        summaryRes?.data?.data || {
          total_income: 0,
          monthly_income: 0,
          total_count: 0,
          by_source: [],
        }
      );
    } catch (err) {
      console.error("LOAD INCOMES ERROR:", err);
      toast.error(err?.response?.data?.message || "Unable to load incomes");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, sourceFilter, accountFilter, dateFilter]);

  const handleAdd = async (event) => {
    event.preventDefault();
    const resolvedSource =
      source === "Other" && customSource.trim()
        ? customSource.trim()
        : source;

    if (!resolvedSource) {
      toast.error("Income source is required");
      return;
    }
    if (!amount || Number(amount) <= 0) {
      toast.error("Amount must be greater than 0");
      return;
    }
    if (!incomeDate) {
      toast.error("Income date is required");
      return;
    }

    try {
      setSubmitting(true);
      await addIncome({
        source: resolvedSource,
        ...(accountId ? { accountId: Number(accountId) } : {}),
        amount: Number(amount),
        incomeDate,
        note: note.trim() || null,
      });

      setAmount("");
      setNote("");
      setCustomSource("");
      setAccountId("");
      setIncomeDate(new Date().toISOString().slice(0, 10));
      toast.success("Income added successfully");
      await loadData();
    } catch (err) {
      console.error("ADD INCOME ERROR:", err);
      toast.error(err?.response?.data?.message || "Failed to add income");
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (income) => {
    setEditingId(income.id);
    setEditData({
      source: income.source || "Salary",
      accountId: income.account_id ? String(income.account_id) : "",
      amount: income.amount !== undefined ? String(income.amount) : "",
      incomeDate: formatInputDate(income.income_date),
      note: income.note || "",
    });
  };

  const handleUpdate = async () => {
    const parsedAmount = Number(editData.amount);
    if (!editData.source?.trim()) {
      toast.error("Source is required");
      return;
    }
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      toast.error("Valid amount is required");
      return;
    }
    if (!editData.incomeDate) {
      toast.error("Date is required");
      return;
    }

    try {
      setSavingEdit(true);
      await updateIncome(editingId, {
        source: editData.source.trim(),
        accountId: editData.accountId ? Number(editData.accountId) : null,
        amount: parsedAmount,
        incomeDate: editData.incomeDate,
        note: editData.note?.trim() || null,
      });
      setEditingId(null);
      toast.success("Income updated");
      await loadData();
    } catch (err) {
      console.error("UPDATE INCOME ERROR:", err);
      toast.error(err?.response?.data?.message || "Update failed");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this income entry?")) return;
    try {
      await deleteIncome(id);
      toast.success("Income deleted");
      await loadData();
    } catch (err) {
      console.error("DELETE INCOME ERROR:", err);
      toast.error(err?.response?.data?.message || "Delete failed");
    }
  };

  const handleExportCsv = async () => {
    try {
      setExporting(true);
      const res = await exportIncomes({
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(sourceFilter ? { source: sourceFilter } : {}),
        ...(accountFilter ? { accountId: accountFilter } : {}),
        ...(dateFilter ? { startDate: dateFilter, endDate: dateFilter } : {}),
      });
      const blob = new Blob([res.data], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "incomes-export.csv");
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Incomes exported to CSV");
    } catch (err) {
      console.error("EXPORT INCOMES ERROR:", err);
      toast.error("Failed to export incomes");
    } finally {
      setExporting(false);
    }
  };

  const availableSources = useMemo(() => {
    const set = new Set(INCOME_SOURCES);
    incomes.forEach((item) => {
      if (item.source) set.add(item.source);
    });
    return Array.from(set);
  }, [incomes]);

  const filteredIncomes = useMemo(() => {
    return (incomes || []).filter((item) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        (item.source || "").toLowerCase().includes(q) ||
        (item.account_name || "").toLowerCase().includes(q) ||
        (item.note || "").toLowerCase().includes(q);
      const matchesSource = !sourceFilter || item.source === sourceFilter;
      const matchesAccount =
        !accountFilter || String(item.account_id) === String(accountFilter);
      const matchesDate =
        !dateFilter || formatInputDate(item.income_date) === dateFilter;
      return matchesSearch && matchesSource && matchesAccount && matchesDate;
    });
  }, [incomes, search, sourceFilter, accountFilter, dateFilter]);

  const filteredTotal = useMemo(
    () =>
      filteredIncomes.reduce((acc, item) => acc + Number(item.amount || 0), 0),
    [filteredIncomes]
  );

  const totalPages = Math.max(1, Math.ceil(filteredIncomes.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedIncomes = filteredIncomes.slice(
    (safePage - 1) * itemsPerPage,
    safePage * itemsPerPage
  );

  const topSource = summary?.by_source?.[0];

  return (
    <AppShell>
      {/* BACKGROUND GLOW */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute left-[-120px] top-[-120px] h-[320px] w-[320px] rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="absolute bottom-[-150px] right-[-120px] h-[320px] w-[320px] rounded-full bg-emerald-400/10 blur-3xl" />
      </div>

      <div className="relative z-10 space-y-6">
        <PageHeader
          eyebrow="Cash Inflow Management"
          title="Income & Earnings"
          description="Record salary, freelance payouts, investments, and side income to track your real net cashflow."
          actions={
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={exporting || incomes.length === 0}
              className={`${secondaryButtonClass} border-cyan-200/80 text-cyan-700 hover:bg-cyan-50 dark:border-cyan-900/40 dark:text-cyan-300 dark:hover:bg-cyan-950/30`}
            >
              <ArrowDownToLine size={16} />
              <span>{exporting ? "Exporting..." : "Export CSV"}</span>
            </button>
          }
        />

        {/* SUMMARY CARDS */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="relative overflow-hidden rounded-[26px] border border-cyan-100/80 bg-white/80 p-5 shadow-[0_12px_36px_rgba(6,182,212,0.08)] backdrop-blur-2xl dark:border-cyan-900/30 dark:bg-slate-900/80">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  This Month Income
                </p>
                <h3 className="mt-2 text-2xl font-black text-slate-900 dark:text-white sm:text-3xl">
                  {formatCurrency(summary.monthly_income)}
                </h3>
                <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Current month earnings
                </p>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/25">
                <TrendingUp size={20} />
              </div>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[26px] border border-emerald-100/80 bg-white/80 p-5 shadow-[0_12px_36px_rgba(16,185,129,0.08)] backdrop-blur-2xl dark:border-emerald-900/30 dark:bg-slate-900/80">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  All-Time Income
                </p>
                <h3 className="mt-2 text-2xl font-black text-slate-900 dark:text-white sm:text-3xl">
                  {formatCurrency(summary.total_income)}
                </h3>
                <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                  {summary.total_count} recorded entries
                </p>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-green-600 text-white shadow-lg shadow-emerald-500/25">
                <Coins size={20} />
              </div>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[26px] border border-violet-100/80 bg-white/80 p-5 shadow-[0_12px_36px_rgba(139,92,246,0.08)] backdrop-blur-2xl dark:border-violet-900/30 dark:bg-slate-900/80">
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Top Income Source
                </p>
                <h3 className="mt-2 truncate text-2xl font-black text-slate-900 dark:text-white sm:text-3xl">
                  {topSource ? topSource.source : "None yet"}
                </h3>
                <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                  {topSource
                    ? `${formatCurrency(topSource.total)} total`
                    : "Add an income to see"}
                </p>
              </div>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-lg shadow-violet-500/25">
                <Briefcase size={20} />
              </div>
            </div>
          </div>
        </div>

        {/* MAIN GRID */}
        <div className="grid items-start gap-6 xl:grid-cols-[380px_minmax(0,1fr)] 2xl:grid-cols-[420px_minmax(0,1fr)]">
          {/* ADD INCOME FORM */}
          <form
            onSubmit={handleAdd}
            className="group relative overflow-hidden rounded-[30px] border border-cyan-200/40 bg-white/80 p-6 shadow-2xl shadow-cyan-500/5 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/80"
          >
            <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-cyan-500/10 blur-3xl" />

            <div className="relative z-10 mb-5 flex items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-cyan-200/50 bg-cyan-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-cyan-700 dark:border-cyan-900/30 dark:bg-cyan-950/30 dark:text-cyan-300">
                  <Sparkles size={12} />
                  Add Inflow
                </div>
                <h2 className="mt-3 text-xl font-bold text-slate-900 dark:text-white">
                  Record Income
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Log salary, freelance, or any earnings
                </p>
              </div>

              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/25">
                <Wallet size={20} />
              </div>
            </div>

            <div className="relative z-10 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Source
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {INCOME_SOURCES.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setSource(item)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                        source === item
                          ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-500/20"
                          : "border border-slate-200 bg-white text-slate-600 hover:border-cyan-300 hover:text-cyan-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              {source === "Other" && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Custom Source Name
                  </label>
                  <input
                    type="text"
                    value={customSource}
                    onChange={(e) => setCustomSource(e.target.value)}
                    placeholder="e.g. Dividend, Cashback, Side Hustle"
                    className={`${controlClass} w-full`}
                  />
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Amount (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="e.g. 50000"
                  className={`${controlClass} w-full`}
                  required
                />
              </div>

              {accounts.length > 0 && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Credit To Account (Optional)
                  </label>
                  <select
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    className={`${controlClass} w-full`}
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

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Date Received
                </label>
                <input
                  type="date"
                  value={incomeDate}
                  onChange={(e) => setIncomeDate(e.target.value)}
                  className={`${controlClass} w-full`}
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  maxLength={255}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. November salary / Client project"
                  className={`${controlClass} w-full`}
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 text-sm font-semibold text-white shadow-lg shadow-cyan-500/25 transition-all duration-300 hover:scale-[1.01] hover:shadow-cyan-500/40 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Plus size={18} />
                <span>{submitting ? "Saving..." : "Add Income"}</span>
              </button>
            </div>
          </form>

          {/* INCOME LEDGER LIST */}
          <div className="min-w-0">
            {loading ? (
              <div className="overflow-hidden rounded-[30px] border border-cyan-100/70 bg-white/70 p-6 shadow-[0_20px_80px_rgba(6,182,212,0.08)] backdrop-blur-2xl dark:border-cyan-900/30 dark:bg-slate-950/70">
                <PanelSkeleton rows={8} />
              </div>
            ) : (
              <section className="overflow-hidden rounded-[30px] border border-cyan-100/70 bg-white/80 p-5 shadow-[0_20px_80px_rgba(6,182,212,0.08)] backdrop-blur-2xl sm:p-6 dark:border-slate-800 dark:bg-slate-900/80">
                {/* FILTER BAR */}
                <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      Income History
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Showing {filteredIncomes.length} entries • Total:{" "}
                      <span className="font-bold text-cyan-600 dark:text-cyan-400">
                        {formatCurrency(filteredTotal)}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative min-w-[180px] flex-1 sm:flex-initial">
                      <Search
                        size={15}
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                      />
                      <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search source or note..."
                        className={`${controlClass} w-full pl-9`}
                      />
                    </div>

                    <select
                      value={sourceFilter}
                      onChange={(e) => setSourceFilter(e.target.value)}
                      className={controlClass}
                    >
                      <option value="">All Sources</option>
                      {availableSources.map((src) => (
                        <option key={src} value={src}>
                          {src}
                        </option>
                      ))}
                    </select>

                    {accounts.length > 0 && (
                      <select
                        value={accountFilter}
                        onChange={(e) => setAccountFilter(e.target.value)}
                        className={controlClass}
                      >
                        <option value="">All Wallets</option>
                        {accounts.map((acc) => (
                          <option key={acc.id} value={String(acc.id)}>
                            {acc.name}
                          </option>
                        ))}
                      </select>
                    )}

                    <input
                      type="date"
                      value={dateFilter}
                      onChange={(e) => setDateFilter(e.target.value)}
                      className={controlClass}
                    />

                    {(search || sourceFilter || accountFilter || dateFilter) && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearch("");
                          setSourceFilter("");
                          setAccountFilter("");
                          setDateFilter("");
                        }}
                        className={secondaryButtonClass}
                        title="Reset filters"
                      >
                        <RotateCcw size={15} />
                      </button>
                    )}
                  </div>
                </div>

                {/* LIST */}
                {paginatedIncomes.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-cyan-200/70 bg-cyan-50/20 px-6 py-12 text-center dark:border-cyan-900/30 dark:bg-cyan-950/10">
                    <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/20">
                      <Banknote size={24} />
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      No income entries found
                    </h3>
                    <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                      Record your salary, freelance earnings, or other inflows using the form on the left.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {paginatedIncomes.map((item) => {
                      const isEditing = editingId === item.id;
                      const badgeStyle =
                        SOURCE_BADGE_MAP[item.source] || SOURCE_BADGE_MAP.Other;

                      if (isEditing) {
                        return (
                          <div
                            key={item.id}
                            className="rounded-2xl border border-cyan-300 bg-cyan-50/50 p-4 dark:border-cyan-800 dark:bg-cyan-950/20"
                          >
                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                              <input
                                type="text"
                                value={editData.source}
                                onChange={(e) =>
                                  setEditData((prev) => ({
                                    ...prev,
                                    source: e.target.value,
                                  }))
                                }
                                placeholder="Source"
                                className={controlClass}
                              />
                              <input
                                type="number"
                                min="1"
                                step="0.01"
                                value={editData.amount}
                                onChange={(e) =>
                                  setEditData((prev) => ({
                                    ...prev,
                                    amount: e.target.value,
                                  }))
                                }
                                placeholder="Amount"
                                className={controlClass}
                              />
                              <input
                                type="date"
                                value={editData.incomeDate}
                                onChange={(e) =>
                                  setEditData((prev) => ({
                                    ...prev,
                                    incomeDate: e.target.value,
                                  }))
                                }
                                className={controlClass}
                              />
                              <input
                                type="text"
                                value={editData.note}
                                onChange={(e) =>
                                  setEditData((prev) => ({
                                    ...prev,
                                    note: e.target.value,
                                  }))
                                }
                                placeholder="Note"
                                className={controlClass}
                              />
                              {accounts.length > 0 && (
                                <select
                                  value={editData.accountId}
                                  onChange={(e) =>
                                    setEditData((prev) => ({
                                      ...prev,
                                      accountId: e.target.value,
                                    }))
                                  }
                                  className={`${controlClass} sm:col-span-2 lg:col-span-4`}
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
                            <div className="mt-3 flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className={secondaryButtonClass}
                              >
                                <X size={15} />
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={savingEdit}
                                onClick={handleUpdate}
                                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
                              >
                                <Check size={15} />
                                {savingEdit ? "Saving..." : "Save"}
                              </button>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={item.id}
                          className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/70 bg-white/80 p-4 transition-all hover:border-cyan-200 hover:shadow-md sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-cyan-900/50"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${badgeStyle}`}
                              >
                                {item.source}
                              </span>
                              {item.account_name && (
                                <span className="inline-flex items-center rounded-full border border-cyan-200/70 bg-cyan-50 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-700 dark:border-cyan-900/40 dark:bg-cyan-950/40 dark:text-cyan-300">
                                  {item.account_name}
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                                <Calendar size={12} />
                                {formatDate(item.income_date)}
                              </span>
                            </div>
                            <p className="truncate text-sm font-medium text-slate-700 dark:text-slate-300">
                              {item.note || "No note added"}
                            </p>
                          </div>

                          <div className="flex items-center justify-between gap-3 sm:justify-end">
                            <span className="text-lg font-black text-emerald-600 dark:text-emerald-400">
                              +{formatCurrency(item.amount)}
                            </span>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => startEdit(item)}
                                aria-label="Edit income"
                                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-cyan-300 hover:bg-cyan-50 hover:text-cyan-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(item.id)}
                                aria-label="Delete income"
                                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200/80 bg-rose-50 text-rose-600 transition hover:bg-rose-100 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-400"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* PAGINATION */}
                {totalPages > 1 && (
                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Page {safePage} of {totalPages}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        className={secondaryButtonClass}
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() =>
                          setCurrentPage((p) => Math.min(totalPages, p + 1))
                        }
                        className={secondaryButtonClass}
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
