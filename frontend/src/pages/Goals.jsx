import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  History,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Target,
  Trash2,
  Trophy,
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
  addGoalTransaction,
  createGoal,
  deleteGoal,
  deleteGoalTransaction,
  getGoals,
  updateGoal,
} from "../api/goals";
import { formatCurrency, formatDate } from "../utils/format";

const GOAL_TEMPLATES = [
  { title: "Emergency Fund", category: "Emergency", targetAmount: "100000", priority: "high", color: "emerald" },
  { title: "MacBook / Gadget", category: "Gadget", targetAmount: "85000", priority: "medium", color: "violet" },
  { title: "Vacation Trip", category: "Travel", targetAmount: "40000", priority: "medium", color: "cyan" },
  { title: "Bike / Car Fund", category: "Vehicle", targetAmount: "150000", priority: "high", color: "amber" },
  { title: "Investment Corpus", category: "Investment", targetAmount: "200000", priority: "high", color: "rose" },
];

const GOAL_CATEGORIES = [
  "Emergency",
  "Gadget",
  "Travel",
  "Vehicle",
  "Home",
  "Education",
  "Investment",
  "Wedding",
  "General",
];

const COLOR_THEMES = {
  emerald: {
    bar: "from-emerald-500 to-green-600",
    pill: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
  },
  cyan: {
    bar: "from-cyan-500 to-blue-600",
    pill: "bg-cyan-100 text-cyan-700 dark:bg-cyan-950/50 dark:text-cyan-300",
  },
  violet: {
    bar: "from-violet-500 to-indigo-600",
    pill: "bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300",
  },
  amber: {
    bar: "from-amber-500 to-orange-600",
    pill: "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
  },
  rose: {
    bar: "from-rose-500 to-pink-600",
    pill: "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300",
  },
};

const initialForm = {
  title: "",
  category: "Emergency",
  targetAmount: "",
  initialSavedAmount: "",
  accountId: "",
  targetDate: "",
  priority: "medium",
  color: "emerald",
  status: "active",
  note: "",
};

export default function Goals() {
  const [goals, setGoals] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [summary, setSummary] = useState({
    total_goals: 0,
    active_count: 0,
    completed_count: 0,
    paused_count: 0,
    total_target: 0,
    total_saved: 0,
    total_remaining: 0,
    overall_progress: 0,
    total_monthly_required: 0,
  });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Form state
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(initialForm);

  // Filters
  const [search, setSearch] = useState("");
  const [statusTab, setStatusTab] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("");

  // Quick deposit/withdraw panel & history expansion per goal
  const [activeTxGoalId, setActiveTxGoalId] = useState(null);
  const [txForm, setTxForm] = useState({
    type: "deposit",
    amount: "",
    transactionDate: new Date().toISOString().slice(0, 10),
    accountId: "",
    note: "",
  });
  const [savingTx, setSavingTx] = useState(false);
  const [expandedHistoryId, setExpandedHistoryId] = useState(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [goalsRes, accRes] = await Promise.all([
        getGoals(),
        getAccounts().catch(() => ({ data: { data: { accounts: [] } } })),
      ]);

      const payload = goalsRes?.data?.data || {};
      setGoals(payload.goals || []);
      setSummary(
        payload.summary || {
          total_goals: 0,
          active_count: 0,
          completed_count: 0,
          paused_count: 0,
          total_target: 0,
          total_saved: 0,
          total_remaining: 0,
          overall_progress: 0,
          total_monthly_required: 0,
        }
      );
      setAccounts(accRes?.data?.data?.accounts || []);
    } catch (err) {
      console.error("LOAD GOALS ERROR:", err);
      toast.error(err?.response?.data?.message || "Failed to load savings goals");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetForm = () => {
    setEditingId(null);
    setForm(initialForm);
  };

  const startEdit = (goal) => {
    setEditingId(goal.id);
    setForm({
      title: goal.title || "",
      category: goal.category || "General",
      targetAmount: String(goal.target_amount || ""),
      initialSavedAmount: "",
      accountId: "",
      targetDate: goal.target_date || "",
      priority: goal.priority || "medium",
      color: goal.color || "emerald",
      status: goal.status || "active",
      note: goal.note || "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const targetAmt = Number(form.targetAmount);
    if (!form.title.trim()) {
      toast.error("Goal title is required");
      return;
    }
    if (!targetAmt || targetAmt <= 0) {
      toast.error("Target amount must be greater than 0");
      return;
    }

    try {
      setSubmitting(true);
      if (editingId) {
        await updateGoal(editingId, {
          title: form.title.trim(),
          category: form.category,
          targetAmount: targetAmt,
          targetDate: form.targetDate || null,
          priority: form.priority,
          color: form.color,
          status: form.status,
          note: form.note.trim() || null,
        });
        toast.success("Goal updated!");
      } else {
        await createGoal({
          title: form.title.trim(),
          category: form.category,
          targetAmount: targetAmt,
          initialSavedAmount: form.initialSavedAmount
            ? Number(form.initialSavedAmount)
            : 0,
          ...(form.accountId ? { accountId: Number(form.accountId) } : {}),
          targetDate: form.targetDate || null,
          priority: form.priority,
          color: form.color,
          note: form.note.trim() || null,
        });
        toast.success("Savings goal created!");
      }
      resetForm();
      await loadData();
    } catch (err) {
      console.error("SAVE GOAL ERROR:", err);
      toast.error(err?.response?.data?.message || "Failed to save goal");
    } finally {
      setSubmitting(false);
    }
  };

  const openTxPanel = (goalId, type) => {
    if (activeTxGoalId === goalId && txForm.type === type) {
      setActiveTxGoalId(null);
      return;
    }
    setActiveTxGoalId(goalId);
    setTxForm({
      type,
      amount: "",
      transactionDate: new Date().toISOString().slice(0, 10),
      accountId: "",
      note: "",
    });
  };

  const handleRecordTx = async (e, goalId) => {
    e.preventDefault();
    const amt = Number(txForm.amount);
    if (!amt || amt <= 0) {
      toast.error("Enter a valid positive amount");
      return;
    }

    try {
      setSavingTx(true);
      const res = await addGoalTransaction(goalId, {
        type: txForm.type,
        amount: amt,
        transactionDate: txForm.transactionDate,
        ...(txForm.accountId ? { accountId: Number(txForm.accountId) } : {}),
        note: txForm.note.trim() || null,
      });
      toast.success(res?.data?.message || "Saved!");
      setActiveTxGoalId(null);
      await loadData();
    } catch (err) {
      console.error("GOAL TX ERROR:", err);
      toast.error(err?.response?.data?.message || "Transaction failed");
    } finally {
      setSavingTx(false);
    }
  };

  const handleDeleteTx = async (goalId, txId) => {
    if (!window.confirm("Delete this transaction and update goal balance?")) {
      return;
    }
    try {
      await deleteGoalTransaction(goalId, txId);
      toast.success("Transaction removed");
      await loadData();
    } catch (err) {
      console.error("DELETE GOAL TX ERROR:", err);
      toast.error(err?.response?.data?.message || "Unable to remove transaction");
    }
  };

  const handleTogglePause = async (goal) => {
    const nextStatus = goal.status === "paused" ? "active" : "paused";
    try {
      await updateGoal(goal.id, {
        title: goal.title,
        category: goal.category,
        targetAmount: goal.target_amount,
        targetDate: goal.target_date || null,
        priority: goal.priority,
        color: goal.color,
        status: nextStatus,
        note: goal.note || null,
      });
      toast.success(nextStatus === "paused" ? "Goal paused" : "Goal resumed");
      await loadData();
    } catch (err) {
      console.error("TOGGLE GOAL ERROR:", err);
      toast.error("Failed to update status");
    }
  };

  const handleDeleteGoal = async (goal) => {
    if (!window.confirm(`Delete goal "${goal.title}" and its contribution history?`)) {
      return;
    }
    try {
      await deleteGoal(goal.id);
      if (editingId === goal.id) resetForm();
      toast.success("Savings goal deleted");
      await loadData();
    } catch (err) {
      console.error("DELETE GOAL ERROR:", err);
      toast.error("Delete failed");
    }
  };

  // Live preview of required monthly pace when creating/editing
  const formMonthlyPreview = useMemo(() => {
    const target = Number(form.targetAmount || 0);
    const initial = editingId ? 0 : Number(form.initialSavedAmount || 0);
    const remaining = Math.max(target - initial, 0);
    if (!remaining || !form.targetDate) return null;

    const today = new Date().toISOString().slice(0, 10);
    const days = Math.round(
      (Date.parse(`${form.targetDate}T00:00:00Z`) -
        Date.parse(`${today}T00:00:00Z`)) /
        86400000
    );
    if (days <= 0) return remaining;
    return remaining / Math.max(days / 30.4375, 1);
  }, [form.targetAmount, form.initialSavedAmount, form.targetDate, editingId]);

  const filteredGoals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return goals.filter((g) => {
      const matchesSearch =
        !q ||
        (g.title || "").toLowerCase().includes(q) ||
        (g.category || "").toLowerCase().includes(q) ||
        (g.note || "").toLowerCase().includes(q);
      if (!matchesSearch) return false;
      if (priorityFilter && g.priority !== priorityFilter) return false;
      if (statusTab !== "all" && g.status !== statusTab) return false;
      return true;
    });
  }, [goals, search, statusTab, priorityFilter]);

  return (
    <AppShell>
      {/* BACKGROUND GLOW */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute left-[-120px] top-[-120px] h-[320px] w-[320px] rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="absolute bottom-[-150px] right-[-120px] h-[320px] w-[320px] rounded-full bg-amber-400/10 blur-3xl" />
      </div>

      <div className="relative z-10 space-y-6">
        <PageHeader
          eyebrow="Target & Milestone Planning"
          title="Savings Goals"
          description="Set financial milestones, track contributions and withdrawals, and calculate the monthly pace needed to hit every target on time."
        />

        {/* KPI SUMMARY CARDS */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-[26px] border border-emerald-100/80 bg-white/80 p-5 shadow-[0_12px_36px_rgba(16,185,129,0.08)] backdrop-blur-2xl dark:border-emerald-900/30 dark:bg-slate-900/80">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Total Saved in Goals
            </p>
            <h3 className="mt-2 text-2xl font-black text-emerald-600 dark:text-emerald-400 sm:text-3xl">
              {formatCurrency(summary.total_saved)}
            </h3>
            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              {summary.completed_count} completed • {summary.active_count} active
            </p>
          </div>

          <div className="rounded-[26px] border border-cyan-100/80 bg-white/80 p-5 shadow-[0_12px_36px_rgba(6,182,212,0.08)] backdrop-blur-2xl dark:border-cyan-900/30 dark:bg-slate-900/80">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Combined Target
            </p>
            <h3 className="mt-2 text-2xl font-black text-slate-900 dark:text-white sm:text-3xl">
              {formatCurrency(summary.total_target)}
            </h3>
            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              Remaining: {formatCurrency(summary.total_remaining)}
            </p>
          </div>

          <div className="rounded-[26px] border border-violet-100/80 bg-white/80 p-5 shadow-[0_12px_36px_rgba(139,92,246,0.08)] backdrop-blur-2xl dark:border-violet-900/30 dark:bg-slate-900/80">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Overall Progress
            </p>
            <h3 className="mt-2 text-2xl font-black text-slate-900 dark:text-white sm:text-3xl">
              {summary.overall_progress}%
            </h3>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-500 to-indigo-600"
                style={{ width: `${Math.min(summary.overall_progress, 100)}%` }}
              />
            </div>
          </div>

          <div className="rounded-[26px] border border-amber-100/80 bg-white/80 p-5 shadow-[0_12px_36px_rgba(245,158,11,0.08)] backdrop-blur-2xl dark:border-amber-900/30 dark:bg-slate-900/80">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Monthly Saving Pace
            </p>
            <h3 className="mt-2 text-2xl font-black text-slate-900 dark:text-white sm:text-3xl">
              {formatCurrency(summary.total_monthly_required)}
            </h3>
            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              Needed/mo for deadline goals
            </p>
          </div>
        </div>

        {/* MAIN GRID */}
        <div className="grid items-start gap-6 xl:grid-cols-[400px_minmax(0,1fr)]">
          {/* CREATE / EDIT GOAL FORM */}
          <form
            onSubmit={handleSubmit}
            className="relative overflow-hidden rounded-[30px] border border-emerald-200/40 bg-white/85 p-6 shadow-2xl shadow-emerald-500/5 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/85"
          >
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200/60 bg-emerald-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700 dark:border-emerald-900/30 dark:bg-emerald-950/30 dark:text-emerald-300">
                  <Sparkles size={12} />
                  {editingId ? "Edit Goal" : "New Milestone"}
                </div>
                <h2 className="mt-3 text-xl font-bold text-slate-900 dark:text-white">
                  {editingId ? "Update Savings Goal" : "Create Savings Goal"}
                </h2>
              </div>

              {editingId ? (
                <button
                  type="button"
                  onClick={resetForm}
                  className={secondaryButtonClass}
                >
                  <X size={14} />
                  Cancel
                </button>
              ) : (
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-green-600 text-white shadow-lg shadow-emerald-500/25">
                  <Target size={20} />
                </div>
              )}
            </div>

            {!editingId && (
              <div className="mb-4">
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Quick Goal Ideas
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {GOAL_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.title}
                      type="button"
                      onClick={() =>
                        setForm((p) => ({
                          ...p,
                          title: tpl.title,
                          category: tpl.category,
                          targetAmount: tpl.targetAmount,
                          priority: tpl.priority,
                          color: tpl.color,
                        }))
                      }
                      className="rounded-xl border border-emerald-200/70 bg-emerald-50/60 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-300"
                    >
                      + {tpl.title}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Goal Title
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g. Emergency Fund, Europe Trip"
                  className={`${controlClass} w-full`}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, category: e.target.value }))
                    }
                    className={`${controlClass} w-full`}
                  >
                    {GOAL_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Priority
                  </label>
                  <select
                    value={form.priority}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, priority: e.target.value }))
                    }
                    className={`${controlClass} w-full`}
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Target Amount (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={form.targetAmount}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, targetAmount: e.target.value }))
                    }
                    placeholder="100000"
                    className={`${controlClass} w-full`}
                    required
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Target Date (Opt)
                  </label>
                  <input
                    type="date"
                    value={form.targetDate}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, targetDate: e.target.value }))
                    }
                    className={`${controlClass} w-full`}
                  />
                </div>
              </div>

              {!editingId && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Initial Saved (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.initialSavedAmount}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          initialSavedAmount: e.target.value,
                        }))
                      }
                      placeholder="0"
                      className={`${controlClass} w-full`}
                    />
                  </div>

                  {accounts.length > 0 && (
                    <div>
                      <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Source Wallet
                      </label>
                      <select
                        value={form.accountId}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, accountId: e.target.value }))
                        }
                        className={`${controlClass} w-full`}
                      >
                        <option value="">Optional</option>
                        {accounts.map((a) => (
                          <option key={a.id} value={String(a.id)}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Theme Color
                </label>
                <div className="flex items-center gap-2">
                  {Object.keys(COLOR_THEMES).map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, color: col }))}
                      aria-label={`Color ${col}`}
                      className={`h-7 w-7 rounded-full bg-gradient-to-br ${COLOR_THEMES[col].bar} transition ${
                        form.color === col
                          ? "ring-2 ring-slate-900 ring-offset-2 dark:ring-white"
                          : "opacity-70 hover:opacity-100"
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  maxLength={255}
                  value={form.note}
                  onChange={(e) => setForm((p) => ({ ...p, note: e.target.value }))}
                  placeholder="e.g. 6 months living expenses"
                  className={`${controlClass} w-full`}
                />
              </div>

              {formMonthlyPreview !== null && (
                <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-300">
                  Target pace: save approx{" "}
                  <strong>{formatCurrency(formMonthlyPreview)}/month</strong> to reach on time.
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-green-600 px-5 text-sm font-semibold text-white shadow-lg shadow-emerald-500/25 transition hover:scale-[1.01] disabled:opacity-60"
              >
                <Plus size={18} />
                <span>
                  {submitting
                    ? "Saving..."
                    : editingId
                      ? "Save Changes"
                      : "Create Goal"}
                </span>
              </button>
            </div>
          </form>

          {/* GOALS LIST */}
          <div className="min-w-0">
            {loading ? (
              <div className="rounded-[30px] border border-emerald-100/70 bg-white/70 p-6 backdrop-blur-2xl dark:border-slate-800 dark:bg-slate-950/70">
                <PanelSkeleton rows={8} />
              </div>
            ) : (
              <section className="rounded-[30px] border border-emerald-100/70 bg-white/80 p-5 shadow-[0_20px_80px_rgba(16,185,129,0.08)] backdrop-blur-2xl sm:p-6 dark:border-slate-800 dark:bg-slate-900/80">
                {/* FILTER BAR */}
                <div className="mb-5 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                        Your Goals ({filteredGoals.length})
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Deposit funds, withdraw when needed, and track contribution history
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
                          placeholder="Search goals..."
                          className={`${controlClass} h-10 w-full pl-9`}
                        />
                      </div>

                      <select
                        value={priorityFilter}
                        onChange={(e) => setPriorityFilter(e.target.value)}
                        className={`${controlClass} h-10`}
                      >
                        <option value="">All Priorities</option>
                        <option value="high">High Priority</option>
                        <option value="medium">Medium Priority</option>
                        <option value="low">Low Priority</option>
                      </select>

                      {(search || priorityFilter || statusTab !== "all") && (
                        <button
                          type="button"
                          onClick={() => {
                            setSearch("");
                            setPriorityFilter("");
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
                      { id: "all", label: `All (${summary.total_goals})` },
                      { id: "active", label: `Active (${summary.active_count})` },
                      { id: "completed", label: `Completed (${summary.completed_count})` },
                      { id: "paused", label: `Paused (${summary.paused_count})` },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setStatusTab(tab.id)}
                        className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                          statusTab === tab.id
                            ? "bg-gradient-to-r from-emerald-500 to-green-600 text-white shadow-sm"
                            : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* GOAL CARDS */}
                {filteredGoals.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-emerald-200/70 bg-emerald-50/20 px-6 py-14 text-center dark:border-emerald-900/30 dark:bg-emerald-950/10">
                    <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-green-600 text-white shadow-lg shadow-emerald-500/20">
                      <Target size={24} />
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      No savings goals found
                    </h3>
                    <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                      Create your first milestone on the left to start tracking deposits toward your targets.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredGoals.map((goal) => {
                      const theme = COLOR_THEMES[goal.color] || COLOR_THEMES.emerald;
                      const isCompleted = goal.status === "completed";
                      const isPaused = goal.status === "paused";
                      const isTxOpen = activeTxGoalId === goal.id;
                      const isHistoryOpen = expandedHistoryId === goal.id;

                      return (
                        <div
                          key={goal.id}
                          className={`rounded-2xl border p-5 transition ${
                            isCompleted
                              ? "border-emerald-300/80 bg-emerald-50/40 dark:border-emerald-800/60 dark:bg-emerald-950/15"
                              : isPaused
                                ? "border-slate-200/70 bg-slate-50/60 opacity-85 dark:border-slate-800 dark:bg-slate-900/40"
                                : "border-slate-200/80 bg-white/95 shadow-sm dark:border-slate-800 dark:bg-slate-900/80"
                          }`}
                        >
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div className="min-w-0 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                                  {goal.title}
                                </h3>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${theme.pill}`}
                                >
                                  {goal.category}
                                </span>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                                    goal.priority === "high"
                                      ? "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                                      : goal.priority === "low"
                                        ? "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                                        : "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                                  }`}
                                >
                                  {goal.priority}
                                </span>
                                {isCompleted && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                                    <Trophy size={11} />
                                    Achieved
                                  </span>
                                )}
                                {isPaused && (
                                  <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                    Paused
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                                {goal.target_date ? (
                                  <span className="inline-flex items-center gap-1">
                                    <Calendar size={12} />
                                    Target: {formatDate(goal.target_date)}
                                    {goal.days_remaining !== null && !isCompleted && (
                                      <strong
                                        className={
                                          goal.is_overdue
                                            ? "text-rose-600 dark:text-rose-400"
                                            : "text-slate-700 dark:text-slate-300"
                                        }
                                      >
                                        {" "}
                                        ({goal.is_overdue
                                          ? `Overdue ${Math.abs(goal.days_remaining)}d`
                                          : `${goal.days_remaining}d left`})
                                      </strong>
                                    )}
                                  </span>
                                ) : (
                                  <span>No deadline set</span>
                                )}
                                {goal.required_per_month > 0 && !isCompleted && (
                                  <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                                    • Pace: {formatCurrency(goal.required_per_month)}/mo
                                  </span>
                                )}
                              </div>

                              {goal.note && (
                                <p className="text-xs text-slate-600 dark:text-slate-300">
                                  {goal.note}
                                </p>
                              )}
                            </div>

                            <div className="shrink-0 text-left sm:text-right">
                              <p className="text-xl font-black text-slate-900 dark:text-white">
                                {formatCurrency(goal.saved_amount)}
                              </p>
                              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                of {formatCurrency(goal.target_amount)} ({goal.progress_percentage}%)
                              </p>
                            </div>
                          </div>

                          {/* PROGRESS BAR */}
                          <div className="mt-3.5">
                            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                              <div
                                className={`h-full rounded-full bg-gradient-to-r ${theme.bar} transition-all duration-500`}
                                style={{
                                  width: `${Math.min(goal.progress_percentage, 100)}%`,
                                }}
                              />
                            </div>
                            <div className="mt-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              <span>
                                {isCompleted ? (
                                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                                    <CheckCircle2 size={12} />
                                    Target reached!
                                  </span>
                                ) : (
                                  `${formatCurrency(goal.remaining_amount)} remaining`
                                )}
                              </span>
                              <span>{goal.transactions?.length || 0} entries</span>
                            </div>
                          </div>

                          {/* ACTION BAR */}
                          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openTxPanel(goal.id, "deposit")}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-95"
                              >
                                <ArrowUpCircle size={13} />
                                Add Money
                              </button>

                              {goal.saved_amount > 0 && (
                                <button
                                  type="button"
                                  onClick={() => openTxPanel(goal.id, "withdraw")}
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-300"
                                >
                                  <ArrowDownCircle size={13} />
                                  Withdraw
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedHistoryId((prev) =>
                                    prev === goal.id ? null : goal.id
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                              >
                                <History size={13} />
                                Ledger
                                {isHistoryOpen ? (
                                  <ChevronUp size={13} />
                                ) : (
                                  <ChevronDown size={13} />
                                )}
                              </button>
                            </div>

                            <div className="flex items-center gap-1.5">
                              {!isCompleted && (
                                <button
                                  type="button"
                                  onClick={() => handleTogglePause(goal)}
                                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                >
                                  {isPaused ? <Play size={12} /> : <Pause size={12} />}
                                  {isPaused ? "Resume" : "Pause"}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => startEdit(goal)}
                                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                              >
                                <Pencil size={12} />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteGoal(goal)}
                                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>

                          {/* INLINE CONTRIBUTION / WITHDRAWAL PANEL */}
                          {isTxOpen && (
                            <form
                              onSubmit={(e) => handleRecordTx(e, goal.id)}
                              className="mt-3 grid gap-2.5 rounded-2xl border border-emerald-200/70 bg-emerald-50/50 p-3.5 sm:grid-cols-2 lg:grid-cols-5 dark:border-emerald-900/40 dark:bg-emerald-950/20"
                            >
                              <input
                                type="number"
                                min="1"
                                step="0.01"
                                placeholder={
                                  txForm.type === "withdraw"
                                    ? "Withdraw amount (₹)"
                                    : "Deposit amount (₹)"
                                }
                                value={txForm.amount}
                                onChange={(e) =>
                                  setTxForm((p) => ({ ...p, amount: e.target.value }))
                                }
                                className={`h-9 rounded-xl ${controlClass}`}
                                required
                              />
                              <input
                                type="date"
                                value={txForm.transactionDate}
                                onChange={(e) =>
                                  setTxForm((p) => ({
                                    ...p,
                                    transactionDate: e.target.value,
                                  }))
                                }
                                className={`h-9 rounded-xl ${controlClass}`}
                                required
                              />
                              {accounts.length > 0 ? (
                                <select
                                  value={txForm.accountId}
                                  onChange={(e) =>
                                    setTxForm((p) => ({
                                      ...p,
                                      accountId: e.target.value,
                                    }))
                                  }
                                  className={`h-9 rounded-xl ${controlClass}`}
                                >
                                  <option value="">Source Wallet (Opt)</option>
                                  {accounts.map((a) => (
                                    <option key={a.id} value={String(a.id)}>
                                      {a.name}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <div className="hidden lg:block" />
                              )}
                              <input
                                type="text"
                                placeholder="Note (optional)"
                                value={txForm.note}
                                onChange={(e) =>
                                  setTxForm((p) => ({ ...p, note: e.target.value }))
                                }
                                className={`h-9 rounded-xl ${controlClass}`}
                              />
                              <div className="flex gap-1.5">
                                <button
                                  type="submit"
                                  disabled={savingTx}
                                  className={`flex-1 rounded-xl px-3 text-xs font-bold text-white shadow-sm ${
                                    txForm.type === "withdraw"
                                      ? "bg-amber-600 hover:bg-amber-700"
                                      : "bg-emerald-600 hover:bg-emerald-700"
                                  }`}
                                >
                                  {savingTx
                                    ? "Saving..."
                                    : txForm.type === "withdraw"
                                      ? "Withdraw"
                                      : "Deposit"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setActiveTxGoalId(null)}
                                  className="rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                >
                                  <X size={14} />
                                </button>
                              </div>
                            </form>
                          )}

                          {/* EXPANDABLE CONTRIBUTION HISTORY */}
                          {isHistoryOpen && (
                            <div className="mt-3 space-y-2 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
                              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                Contribution &amp; Withdrawal Ledger
                              </p>
                              {!goal.transactions || goal.transactions.length === 0 ? (
                                <p className="text-xs text-slate-500">
                                  No deposits or withdrawals recorded yet.
                                </p>
                              ) : (
                                goal.transactions.map((tx) => (
                                  <div
                                    key={tx.id}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-white px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900"
                                  >
                                    <div>
                                      <span
                                        className={`font-bold uppercase ${
                                          tx.type === "deposit"
                                            ? "text-emerald-600 dark:text-emerald-400"
                                            : "text-amber-600 dark:text-amber-400"
                                        }`}
                                      >
                                        {tx.type}
                                      </span>
                                      <span className="ml-2 text-slate-500">
                                        {formatDate(tx.transaction_date)}
                                      </span>
                                      {tx.account_name && (
                                        <span className="ml-2 rounded-full bg-cyan-50 px-2 py-0.5 text-[10px] font-semibold text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-300">
                                          {tx.account_name}
                                        </span>
                                      )}
                                      {tx.note && (
                                        <p className="text-[11px] text-slate-500">
                                          {tx.note}
                                        </p>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <span
                                        className={`font-black ${
                                          tx.type === "deposit"
                                            ? "text-emerald-600 dark:text-emerald-400"
                                            : "text-amber-600 dark:text-amber-400"
                                        }`}
                                      >
                                        {tx.type === "deposit" ? "+" : "-"}
                                        {formatCurrency(tx.amount)}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteTx(goal.id, tx.id)}
                                        className="rounded-lg p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                                        title="Remove entry"
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </div>
                                  </div>
                                ))
                              )}
                            </div>
                          )}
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
