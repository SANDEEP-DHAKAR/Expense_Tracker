import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  Search,
  SkipForward,
  Sparkles,
  Tag,
  Trash2,
  X,
  Zap,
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
import { getCategories } from "../api/categories";
import {
  createRecurringExpense,
  deleteRecurringExpense,
  getRecurringExpenses,
  payRecurringNow,
  skipRecurringCycle,
  syncDueRecurring,
  toggleRecurringExpense,
  updateRecurringExpense,
} from "../api/recurring";
import { formatCurrency, formatDate } from "../utils/format";

const QUICK_TEMPLATES = [
  { title: "House Rent", frequency: "monthly", intervalCount: 1 },
  { title: "WiFi / Broadband", frequency: "monthly", intervalCount: 1 },
  { title: "Netflix / OTT", frequency: "monthly", intervalCount: 1 },
  { title: "Gym Membership", frequency: "monthly", intervalCount: 1 },
  { title: "Home / Bike EMI", frequency: "monthly", intervalCount: 1 },
  { title: "Domain / Cloud", frequency: "yearly", intervalCount: 1 },
];

const FREQUENCY_OPTIONS = [
  { value: "daily", label: "Daily", unit: "day" },
  { value: "weekly", label: "Weekly", unit: "week" },
  { value: "monthly", label: "Monthly", unit: "month" },
  { value: "yearly", label: "Yearly", unit: "year" },
];

function formatFrequencyLabel(freq, interval = 1) {
  const unitMap = {
    daily: "day",
    weekly: "week",
    monthly: "month",
    yearly: "year",
  };
  const unit = unitMap[freq] || freq;
  return Number(interval) === 1
    ? `Every ${unit}`
    : `Every ${interval} ${unit}s`;
}

function estimateMonthly(amount, frequency, intervalCount = 1) {
  const amt = Number(amount || 0);
  const interval = Math.max(Number(intervalCount) || 1, 1);
  if (!amt || amt <= 0) return 0;
  if (frequency === "daily") return (amt * 30.4375) / interval;
  if (frequency === "weekly") return (amt * 4.34524) / interval;
  if (frequency === "yearly") return amt / (12 * interval);
  return amt / interval;
}

const getInitialForm = () => {
  const today = new Date().toISOString().slice(0, 10);
  return {
    title: "",
    amount: "",
    categoryId: "",
    accountId: "",
    frequency: "monthly",
    intervalCount: "1",
    startDate: today,
    nextDueDate: today,
    endDate: "",
    autoLog: true,
    isActive: true,
    logFirstNow: false,
    note: "",
  };
};

export default function Recurring() {
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({
    total_count: 0,
    active_count: 0,
    paused_count: 0,
    due_count: 0,
    auto_log_count: 0,
    monthly_commitment: 0,
    yearly_projection: 0,
  });
  const [categories, setCategories] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [busyId, setBusyId] = useState(null);

  // Form state (Create + Edit)
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(getInitialForm);

  // Filters
  const [search, setSearch] = useState("");
  const [statusTab, setStatusTab] = useState("all"); // 'all' | 'due' | 'active' | 'paused' | 'auto'
  const [freqFilter, setFreqFilter] = useState("");

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [recRes, catRes, accRes] = await Promise.all([
        getRecurringExpenses(),
        getCategories(),
        getAccounts().catch(() => ({ data: { data: { accounts: [] } } })),
      ]);

      const payload = recRes?.data?.data || {};
      setItems(payload.items || []);
      setSummary(
        payload.summary || {
          total_count: 0,
          active_count: 0,
          paused_count: 0,
          due_count: 0,
          auto_log_count: 0,
          monthly_commitment: 0,
          yearly_projection: 0,
        }
      );
      setCategories(catRes?.data?.data || []);
      setAccounts(accRes?.data?.data?.accounts || []);
    } catch (err) {
      console.error("LOAD RECURRING ERROR:", err);
      toast.error(
        err?.response?.data?.message || "Failed to load recurring schedules"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleField = (key, value) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "startDate" && !editingId) {
        next.nextDueDate = value;
      }
      return next;
    });
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(getInitialForm());
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setForm({
      title: item.title || "",
      amount: String(item.amount || ""),
      categoryId: item.category_id ? String(item.category_id) : "",
      accountId: item.account_id ? String(item.account_id) : "",
      frequency: item.frequency || "monthly",
      intervalCount: String(item.interval_count || 1),
      startDate: item.start_date || new Date().toISOString().slice(0, 10),
      nextDueDate: item.next_due_date || item.start_date || "",
      endDate: item.end_date || "",
      autoLog: Boolean(item.auto_log),
      isActive: Boolean(item.is_active),
      logFirstNow: false,
      note: item.note || "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const numericAmount = Number(form.amount);
    const numericInterval = Number(form.intervalCount || 1);

    if (!form.title.trim()) {
      toast.error("Bill / subscription title is required");
      return;
    }
    if (!numericAmount || numericAmount <= 0) {
      toast.error("Amount must be greater than 0");
      return;
    }
    if (!Number.isInteger(numericInterval) || numericInterval < 1) {
      toast.error("Interval must be at least 1");
      return;
    }
    if (!form.startDate) {
      toast.error("Start date is required");
      return;
    }
    if (form.endDate && form.endDate < form.startDate) {
      toast.error("End date cannot be earlier than start date");
      return;
    }

    const payload = {
      title: form.title.trim(),
      amount: numericAmount,
      categoryId: form.categoryId ? Number(form.categoryId) : null,
      accountId: form.accountId ? Number(form.accountId) : null,
      frequency: form.frequency,
      intervalCount: numericInterval,
      startDate: form.startDate,
      nextDueDate: form.nextDueDate || form.startDate,
      endDate: form.endDate || null,
      autoLog: Boolean(form.autoLog),
      isActive: Boolean(form.isActive),
      logFirstNow: !editingId && Boolean(form.logFirstNow),
      note: form.note.trim() || null,
    };

    try {
      setSubmitting(true);
      if (editingId) {
        await updateRecurringExpense(editingId, payload);
        toast.success("Recurring schedule updated!");
      } else {
        await createRecurringExpense(payload);
        toast.success(
          payload.logFirstNow
            ? "Recurring schedule created & first charge logged!"
            : "Recurring schedule created!"
        );
      }
      resetForm();
      await loadData();
    } catch (err) {
      console.error("SAVE RECURRING ERROR:", err);
      toast.error(
        err?.response?.data?.message || "Failed to save recurring rule"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSyncDue = async () => {
    try {
      setSyncing(true);
      const res = await syncDueRecurring();
      toast.success(res?.data?.message || "Schedules synced");
      await loadData();
    } catch (err) {
      console.error("SYNC RECURRING ERROR:", err);
      toast.error(err?.response?.data?.message || "Sync failed");
    } finally {
      setSyncing(false);
    }
  };

  const handlePayNow = async (item) => {
    try {
      setBusyId(item.id);
      await payRecurringNow(item.id);
      toast.success(`Logged ${item.title} & advanced next due date`);
      await loadData();
    } catch (err) {
      console.error("PAY NOW ERROR:", err);
      toast.error(err?.response?.data?.message || "Failed to log expense");
    } finally {
      setBusyId(null);
    }
  };

  const handleSkip = async (item) => {
    try {
      setBusyId(item.id);
      await skipRecurringCycle(item.id);
      toast.success(`Skipped current cycle for ${item.title}`);
      await loadData();
    } catch (err) {
      console.error("SKIP ERROR:", err);
      toast.error(err?.response?.data?.message || "Failed to skip cycle");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggle = async (item) => {
    try {
      setBusyId(item.id);
      const res = await toggleRecurringExpense(item.id);
      toast.success(res?.data?.message || "Status updated");
      await loadData();
    } catch (err) {
      console.error("TOGGLE ERROR:", err);
      toast.error(err?.response?.data?.message || "Failed to update status");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete recurring schedule "${item.title}"?`)) return;
    try {
      setBusyId(item.id);
      await deleteRecurringExpense(item.id);
      if (editingId === item.id) resetForm();
      toast.success("Recurring schedule deleted");
      await loadData();
    } catch (err) {
      console.error("DELETE RECURRING ERROR:", err);
      toast.error(err?.response?.data?.message || "Delete failed");
    } finally {
      setBusyId(null);
    }
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchesSearch =
        !q ||
        (item.title || "").toLowerCase().includes(q) ||
        (item.category_name || "").toLowerCase().includes(q) ||
        (item.note || "").toLowerCase().includes(q);

      if (!matchesSearch) return false;
      if (freqFilter && item.frequency !== freqFilter) return false;
      if (statusTab === "due") return item.is_active && item.is_due;
      if (statusTab === "active") return item.is_active;
      if (statusTab === "paused") return !item.is_active;
      if (statusTab === "auto") return item.is_active && item.auto_log;
      return true;
    });
  }, [items, search, statusTab, freqFilter]);

  const previewMonthly = useMemo(
    () => estimateMonthly(form.amount, form.frequency, form.intervalCount),
    [form.amount, form.frequency, form.intervalCount]
  );

  const todayStr = new Date().toISOString().slice(0, 10);

  return (
    <AppShell>
      {/* BACKGROUND GLOW */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute left-[-120px] top-[-120px] h-[320px] w-[320px] rounded-full bg-violet-500/10 blur-3xl" />
        <div className="absolute bottom-[-150px] right-[-120px] h-[320px] w-[320px] rounded-full bg-emerald-400/10 blur-3xl" />
      </div>

      <div className="relative z-10 space-y-6">
        <PageHeader
          eyebrow="Automated Bills & Subscriptions"
          title="Recurring Expenses"
          description="Automate rent, EMIs, WiFi, and OTT subscriptions with auto-logging, cycle skipping, and monthly commitment tracking."
          actions={
            <button
              type="button"
              onClick={handleSyncDue}
              disabled={syncing}
              className={`${secondaryButtonClass} border-violet-200/80 text-violet-700 hover:bg-violet-50 dark:border-violet-900/40 dark:text-violet-300 dark:hover:bg-violet-950/30`}
            >
              <RefreshCw size={15} className={syncing ? "animate-spin" : ""} />
              <span>{syncing ? "Syncing..." : "Process Due Now"}</span>
            </button>
          }
        />

        {/* KPI SUMMARY CARDS */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-[26px] border border-violet-100/80 bg-white/80 p-5 shadow-[0_12px_36px_rgba(139,92,246,0.08)] backdrop-blur-2xl dark:border-violet-900/30 dark:bg-slate-900/80">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Monthly Commitment
            </p>
            <h3 className="mt-2 text-2xl font-black text-slate-900 dark:text-white sm:text-3xl">
              {formatCurrency(summary.monthly_commitment)}
            </h3>
            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              Normalized across all active cycles
            </p>
          </div>

          <div className="rounded-[26px] border border-cyan-100/80 bg-white/80 p-5 shadow-[0_12px_36px_rgba(6,182,212,0.08)] backdrop-blur-2xl dark:border-cyan-900/30 dark:bg-slate-900/80">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Yearly Projection
            </p>
            <h3 className="mt-2 text-2xl font-black text-slate-900 dark:text-white sm:text-3xl">
              {formatCurrency(summary.yearly_projection)}
            </h3>
            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              Estimated 12-month fixed outflow
            </p>
          </div>

          <div className="rounded-[26px] border border-emerald-100/80 bg-white/80 p-5 shadow-[0_12px_36px_rgba(16,185,129,0.08)] backdrop-blur-2xl dark:border-emerald-900/30 dark:bg-slate-900/80">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Active Schedules
            </p>
            <h3 className="mt-2 text-2xl font-black text-slate-900 dark:text-white sm:text-3xl">
              {summary.active_count}
            </h3>
            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              {summary.auto_log_count} auto-log • {summary.paused_count} paused
            </p>
          </div>

          <div className="rounded-[26px] border border-amber-100/80 bg-white/80 p-5 shadow-[0_12px_36px_rgba(245,158,11,0.08)] backdrop-blur-2xl dark:border-amber-900/30 dark:bg-slate-900/80">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Due / Overdue
            </p>
            <h3 className="mt-2 text-2xl font-black text-slate-900 dark:text-white sm:text-3xl">
              {summary.due_count}
            </h3>
            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              {summary.due_count > 0
                ? "Manual items awaiting action"
                : "All schedules up to date"}
            </p>
          </div>
        </div>

        {/* MAIN GRID */}
        <div className="grid items-start gap-6 xl:grid-cols-[410px_minmax(0,1fr)]">
          {/* CREATE / EDIT FORM */}
          <form
            onSubmit={handleSubmit}
            className="relative overflow-hidden rounded-[30px] border border-violet-200/40 bg-white/85 p-6 shadow-2xl shadow-violet-500/5 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/85"
          >
            <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-violet-500/10 blur-3xl" />

            <div className="relative z-10 mb-5 flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-violet-200/60 bg-violet-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-violet-700 dark:border-violet-900/30 dark:bg-violet-950/30 dark:text-violet-300">
                  <Sparkles size={12} />
                  {editingId ? "Edit Schedule" : "New Schedule"}
                </div>
                <h2 className="mt-3 text-xl font-bold text-slate-900 dark:text-white">
                  {editingId ? "Update Recurring Bill" : "Add Recurring Expense"}
                </h2>
              </div>

              {editingId ? (
                <button
                  type="button"
                  onClick={resetForm}
                  className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  <X size={14} />
                  Cancel
                </button>
              ) : (
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-lg shadow-violet-500/25">
                  <Repeat size={20} />
                </div>
              )}
            </div>

            {/* QUICK TEMPLATES */}
            {!editingId && (
              <div className="relative z-10 mb-4">
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Quick Templates
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.title}
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          title: tpl.title,
                          frequency: tpl.frequency,
                          intervalCount: String(tpl.intervalCount),
                        }))
                      }
                      className="rounded-xl border border-violet-200/70 bg-violet-50/60 px-2.5 py-1 text-[11px] font-semibold text-violet-700 transition hover:bg-violet-100 dark:border-violet-900/40 dark:bg-violet-950/30 dark:text-violet-300"
                    >
                      + {tpl.title}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="relative z-10 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Title / Payee
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={form.title}
                  onChange={(e) => handleField("title", e.target.value)}
                  placeholder="e.g. House Rent, Netflix, JioFiber"
                  className={`${controlClass} w-full`}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Amount (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={form.amount}
                    onChange={(e) => handleField("amount", e.target.value)}
                    placeholder="e.g. 649"
                    className={`${controlClass} w-full`}
                    required
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Category
                  </label>
                  <select
                    value={form.categoryId}
                    onChange={(e) => handleField("categoryId", e.target.value)}
                    className={`${controlClass} w-full`}
                  >
                    <option value="">Uncategorized</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={String(cat.id)}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {accounts.length > 0 && (
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Payment Account (Optional)
                  </label>
                  <select
                    value={form.accountId}
                    onChange={(e) => handleField("accountId", e.target.value)}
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

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Frequency
                  </label>
                  <select
                    value={form.frequency}
                    onChange={(e) => handleField("frequency", e.target.value)}
                    className={`${controlClass} w-full`}
                  >
                    {FREQUENCY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Every N Cycles
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={form.intervalCount}
                    onChange={(e) => handleField("intervalCount", e.target.value)}
                    className={`${controlClass} w-full`}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {editingId ? "Start Date" : "First / Start Date"}
                  </label>
                  <input
                    type="date"
                    value={form.startDate}
                    onChange={(e) => handleField("startDate", e.target.value)}
                    className={`${controlClass} w-full`}
                    required
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {editingId ? "Next Due Date" : "End Date (Optional)"}
                  </label>
                  {editingId ? (
                    <input
                      type="date"
                      value={form.nextDueDate}
                      onChange={(e) => handleField("nextDueDate", e.target.value)}
                      className={`${controlClass} w-full`}
                      required
                    />
                  ) : (
                    <input
                      type="date"
                      value={form.endDate}
                      onChange={(e) => handleField("endDate", e.target.value)}
                      className={`${controlClass} w-full`}
                    />
                  )}
                </div>
              </div>

              {editingId && (
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    End Date (Optional for EMIs)
                  </label>
                  <input
                    type="date"
                    value={form.endDate}
                    onChange={(e) => handleField("endDate", e.target.value)}
                    className={`${controlClass} w-full`}
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  maxLength={255}
                  value={form.note}
                  onChange={(e) => handleField("note", e.target.value)}
                  placeholder="e.g. Auto-debit HDFC card / 12 month EMI"
                  className={`${controlClass} w-full`}
                />
              </div>

              {/* TOGGLES */}
              <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
                <label className="flex cursor-pointer items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Auto-Log on Due Date
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Automatically add to Expenses &amp; notify when due
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={form.autoLog}
                    onChange={(e) => handleField("autoLog", e.target.checked)}
                    className="h-4 w-4 accent-violet-600"
                  />
                </label>

                {!editingId && form.startDate <= todayStr && (
                  <label className="flex cursor-pointer items-center justify-between gap-3 border-t border-slate-200/70 pt-2 dark:border-slate-800">
                    <div>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Log First Charge Now
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Record {form.startDate} immediately &amp; schedule next
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={form.logFirstNow}
                      onChange={(e) =>
                        handleField("logFirstNow", e.target.checked)
                      }
                      className="h-4 w-4 accent-emerald-600"
                    />
                  </label>
                )}
              </div>

              {/* LIVE IMPACT PREVIEW */}
              {Number(form.amount) > 0 && (
                <div className="rounded-2xl border border-violet-200/70 bg-violet-50/60 px-3.5 py-2.5 text-xs font-semibold text-violet-800 dark:border-violet-900/40 dark:bg-violet-950/30 dark:text-violet-300">
                  {formatCurrency(form.amount)}{" "}
                  {formatFrequencyLabel(form.frequency, form.intervalCount)} •
                  Monthly equiv: {formatCurrency(previewMonthly)} • Yearly:{" "}
                  {formatCurrency(previewMonthly * 12)}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-500 to-indigo-600 px-5 text-sm font-semibold text-white shadow-lg shadow-violet-500/25 transition hover:scale-[1.01] disabled:opacity-60"
              >
                <Plus size={18} />
                <span>
                  {submitting
                    ? "Saving..."
                    : editingId
                      ? "Save Changes"
                      : "Create Schedule"}
                </span>
              </button>
            </div>
          </form>

          {/* SCHEDULES LIST */}
          <div className="min-w-0">
            {loading ? (
              <div className="overflow-hidden rounded-[30px] border border-violet-100/70 bg-white/70 p-6 shadow-[0_20px_80px_rgba(139,92,246,0.08)] backdrop-blur-2xl dark:border-violet-900/30 dark:bg-slate-950/70">
                <PanelSkeleton rows={8} />
              </div>
            ) : (
              <section className="overflow-hidden rounded-[30px] border border-violet-100/70 bg-white/80 p-5 shadow-[0_20px_80px_rgba(139,92,246,0.08)] backdrop-blur-2xl sm:p-6 dark:border-slate-800 dark:bg-slate-900/80">
                {/* FILTER CONTROLS */}
                <div className="mb-5 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                        Your Schedules ({filteredItems.length})
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Manage due bills, skip cycles, or pause anytime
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
                          placeholder="Search bills..."
                          className={`${controlClass} h-10 w-full pl-9`}
                        />
                      </div>

                      <select
                        value={freqFilter}
                        onChange={(e) => setFreqFilter(e.target.value)}
                        className={`${controlClass} h-10`}
                      >
                        <option value="">All Frequencies</option>
                        {FREQUENCY_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>

                      {(search || freqFilter || statusTab !== "all") && (
                        <button
                          type="button"
                          onClick={() => {
                            setSearch("");
                            setFreqFilter("");
                            setStatusTab("all");
                          }}
                          className={secondaryButtonClass}
                        >
                          <RotateCcw size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* STATUS TABS */}
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: "all", label: "All" },
                      { id: "due", label: `Due Now (${summary.due_count})` },
                      { id: "active", label: `Active (${summary.active_count})` },
                      { id: "auto", label: `Auto-Log (${summary.auto_log_count})` },
                      { id: "paused", label: `Paused (${summary.paused_count})` },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setStatusTab(tab.id)}
                        className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                          statusTab === tab.id
                            ? "bg-gradient-to-r from-violet-500 to-indigo-600 text-white shadow-sm"
                            : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* ITEMS LIST */}
                {filteredItems.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-violet-200/70 bg-violet-50/20 px-6 py-14 text-center dark:border-violet-900/30 dark:bg-violet-950/10">
                    <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-lg shadow-violet-500/20">
                      <Repeat size={24} />
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      No recurring schedules found
                    </h3>
                    <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                      Add rent, EMIs, WiFi, or subscriptions on the left to automate tracking.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {filteredItems.map((item) => {
                      const isBusy = busyId === item.id;
                      const dueLabel = !item.is_active
                        ? "Paused"
                        : item.is_overdue
                          ? `Overdue by ${Math.abs(item.days_until_due)}d`
                          : item.days_until_due === 0
                            ? "Due Today"
                            : item.days_until_due === 1
                              ? "Due Tomorrow"
                              : `In ${item.days_until_due} days`;

                      return (
                        <div
                          key={item.id}
                          className={`rounded-2xl border p-4 transition-all ${
                            !item.is_active
                              ? "border-slate-200/70 bg-slate-50/70 opacity-80 dark:border-slate-800 dark:bg-slate-900/40"
                              : item.is_due
                                ? "border-amber-300/80 bg-amber-50/40 dark:border-amber-800/60 dark:bg-amber-950/15"
                                : "border-slate-200/80 bg-white/90 hover:border-violet-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900/70"
                          }`}
                        >
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div className="min-w-0 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                                  {item.title}
                                </h3>

                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                    !item.is_active
                                      ? "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                                      : item.is_overdue
                                        ? "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                                        : item.is_due
                                          ? "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                                          : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                                  }`}
                                >
                                  {item.is_due ? (
                                    <AlertCircle size={11} />
                                  ) : (
                                    <Clock size={11} />
                                  )}
                                  {dueLabel}
                                </span>

                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                    item.auto_log
                                      ? "bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300"
                                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                  }`}
                                >
                                  <Zap size={10} />
                                  {item.auto_log ? "Auto-Log ON" : "Manual"}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
                                  <Tag size={11} />
                                  {item.category_name}
                                </span>
                                {item.account_name && (
                                  <span className="inline-flex items-center rounded-full bg-cyan-50 px-2 py-0.5 font-semibold text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-300">
                                    {item.account_name}
                                  </span>
                                )}
                                <span className="inline-flex items-center gap-1">
                                  <Repeat size={11} />
                                  {formatFrequencyLabel(
                                    item.frequency,
                                    item.interval_count
                                  )}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <CalendarClock size={11} />
                                  Next: {formatDate(item.next_due_date)}
                                </span>
                                {item.last_logged_at && (
                                  <span>
                                    Last logged:{" "}
                                    {formatDate(item.last_logged_at)}
                                  </span>
                                )}
                                {item.end_date && (
                                  <span>
                                    Ends: {formatDate(item.end_date)}
                                  </span>
                                )}
                              </div>

                              {item.note && (
                                <p className="text-xs text-slate-600 dark:text-slate-300">
                                  {item.note}
                                </p>
                              )}
                            </div>

                            <div className="shrink-0 text-left sm:text-right">
                              <p className="text-lg font-black text-slate-900 dark:text-white">
                                {formatCurrency(item.amount)}
                              </p>
                              {(item.frequency !== "monthly" ||
                                item.interval_count > 1) && (
                                <p className="text-[11px] font-semibold text-violet-600 dark:text-violet-400">
                                  ≈ {formatCurrency(item.monthly_equivalent)}/mo
                                </p>
                              )}
                            </div>
                          </div>

                          {/* ACTION BAR */}
                          <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                            {item.is_active && (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handlePayNow(item)}
                                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-50"
                                >
                                  <CheckCircle2 size={13} />
                                  Log Now
                                </button>

                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleSkip(item)}
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                >
                                  <SkipForward size={13} />
                                  Skip Cycle
                                </button>
                              </>
                            )}

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggle(item)}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                            >
                              {item.is_active ? (
                                <>
                                  <Pause size={13} />
                                  Pause
                                </>
                              ) : (
                                <>
                                  <Play size={13} />
                                  Resume
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => startEdit(item)}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-100 disabled:opacity-50 dark:border-violet-900/40 dark:bg-violet-950/30 dark:text-violet-300"
                            >
                              <Pencil size={13} />
                              Edit
                            </button>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDelete(item)}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300"
                            >
                              <Trash2 size={13} />
                              Delete
                            </button>
                          </div>
                        </div>
                      );
                    })}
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
