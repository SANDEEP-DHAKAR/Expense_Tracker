import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  FolderKanban,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import toast from "react-hot-toast";

import { controlClass } from "../ui/Primitives";
import { getCategories } from "../../api/categories";
import {
  deleteCategoryBudget,
  getCategoryBudgets,
  setCategoryBudget,
} from "../../api/budgets";
import { formatCurrency } from "../../utils/format";

export default function CategoryBudgetsSection() {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({
    count: 0,
    total_allocated: 0,
    total_spent: 0,
    over_count: 0,
  });
  const [loading, setLoading] = useState(true);

  // Quick form state
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [limitAmount, setLimitAmount] = useState("");
  const [saving, setSaving] = useState(false);

  // Inline edit state
  const [editingId, setEditingId] = useState(null);
  const [editingLimit, setEditingLimit] = useState("");

  const loadCategoryBudgets = useCallback(async (targetMonth) => {
    try {
      setLoading(true);
      const [budgetsRes, catsRes] = await Promise.all([
        getCategoryBudgets(targetMonth),
        getCategories(),
      ]);

      const payload = budgetsRes?.data?.data || {};
      setItems(payload.items || []);
      setSummary(
        payload.summary || {
          count: 0,
          total_allocated: 0,
          total_spent: 0,
          over_count: 0,
        }
      );
      setCategories(catsRes?.data?.data || []);
    } catch (err) {
      console.error("LOAD CATEGORY BUDGETS ERROR:", err);
      toast.error(
        err?.response?.data?.message || "Failed to load category budgets"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategoryBudgets(month);
  }, [month, loadCategoryBudgets]);

  const handleSave = async (event) => {
    event.preventDefault();
    const numericLimit = Number(limitAmount);

    if (!selectedCategoryId) {
      toast.error("Please select a category");
      return;
    }
    if (!numericLimit || numericLimit <= 0) {
      toast.error("Please enter a valid positive limit");
      return;
    }

    try {
      setSaving(true);
      await setCategoryBudget({
        categoryId: Number(selectedCategoryId),
        monthly_limit: numericLimit,
        month,
      });
      toast.success("Category budget saved!");
      setLimitAmount("");
      setSelectedCategoryId("");
      await loadCategoryBudgets(month);
    } catch (err) {
      console.error("SAVE CATEGORY BUDGET ERROR:", err);
      toast.error(
        err?.response?.data?.message || "Failed to save category budget"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleInlineUpdate = async (item) => {
    const numericLimit = Number(editingLimit);
    if (!numericLimit || numericLimit <= 0) {
      toast.error("Enter a valid positive limit");
      return;
    }

    try {
      await setCategoryBudget({
        categoryId: item.category_id,
        monthly_limit: numericLimit,
        month,
      });
      toast.success(`${item.category_name} budget updated!`);
      setEditingId(null);
      await loadCategoryBudgets(month);
    } catch (err) {
      console.error("UPDATE CATEGORY BUDGET ERROR:", err);
      toast.error(err?.response?.data?.message || "Update failed");
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Remove budget limit for ${item.category_name}?`)) {
      return;
    }

    try {
      await deleteCategoryBudget(item.id);
      toast.success("Category budget removed");
      await loadCategoryBudgets(month);
    } catch (err) {
      console.error("DELETE CATEGORY BUDGET ERROR:", err);
      toast.error(err?.response?.data?.message || "Delete failed");
    }
  };

  return (
    <section className="overflow-hidden rounded-[30px] border border-emerald-100/70 bg-white/80 p-5 shadow-[0_20px_80px_rgba(16,185,129,0.08)] backdrop-blur-2xl sm:p-6 dark:border-emerald-900/30 dark:bg-slate-950/70">
      {/* HEADER */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-violet-200/70 bg-violet-50 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-violet-700 dark:border-violet-900/40 dark:bg-violet-950/30 dark:text-violet-300">
            <FolderKanban size={12} />
            Category Guardrails
          </div>
          <h2 className="mt-2 text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
            Category-Wise Budgets
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
            Set individual monthly caps per category and get alerted at 80% &amp; 100% usage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            Allocated:{" "}
            <strong className="text-slate-900 dark:text-white">
              {formatCurrency(summary.total_allocated)}
            </strong>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            Spent:{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">
              {formatCurrency(summary.total_spent)}
            </strong>
          </div>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className={`h-10 rounded-xl ${controlClass}`}
          />
        </div>
      </div>

      {/* SET CATEGORY BUDGET FORM */}
      <form
        onSubmit={handleSave}
        className="mb-6 grid gap-3 rounded-2xl border border-emerald-100/80 bg-emerald-50/40 p-4 sm:grid-cols-[1fr_1fr_auto] dark:border-emerald-900/30 dark:bg-emerald-950/15"
      >
        <select
          value={selectedCategoryId}
          onChange={(e) => setSelectedCategoryId(e.target.value)}
          className={`h-11 rounded-xl ${controlClass}`}
          required
        >
          <option value="">Select Category...</option>
          {categories.map((cat) => (
            <option key={cat.id} value={String(cat.id)}>
              {cat.name}
            </option>
          ))}
        </select>

        <input
          type="number"
          min="1"
          step="0.01"
          value={limitAmount}
          onChange={(e) => setLimitAmount(e.target.value)}
          placeholder="Monthly category limit (₹)"
          className={`h-11 rounded-xl ${controlClass}`}
          required
        />

        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-indigo-600 px-5 text-sm font-semibold text-white shadow-md shadow-violet-500/20 transition hover:scale-[1.01] disabled:opacity-60"
        >
          <Plus size={16} />
          <span>{saving ? "Saving..." : "Set Limit"}</span>
        </button>
      </form>

      {/* CATEGORY BUDGET CARDS */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-36 animate-pulse rounded-2xl border border-slate-200/70 bg-slate-100/70 dark:border-slate-800 dark:bg-slate-900/60"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-violet-200/70 bg-violet-50/20 px-6 py-10 text-center dark:border-violet-900/30 dark:bg-violet-950/10">
          <FolderKanban
            size={28}
            className="mb-2 text-violet-600 dark:text-violet-400"
          />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            No category budgets for {month}
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            Pick a category above (like Food, Travel, or Shopping) to set a dedicated monthly spending limit.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const isOver = item.status === "over";
            const isWarning = item.status === "warning";
            const isEditing = editingId === item.id;

            return (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900/80"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="truncate text-base font-bold text-slate-900 dark:text-white">
                      {item.category_name}
                    </h4>

                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        isOver
                          ? "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                          : isWarning
                            ? "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                            : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                      }`}
                    >
                      {isOver ? (
                        <>
                          <AlertTriangle size={11} />
                          Over
                        </>
                      ) : isWarning ? (
                        <>
                          <AlertTriangle size={11} />
                          Near Limit
                        </>
                      ) : (
                        <>
                          <ShieldCheck size={11} />
                          Healthy
                        </>
                      )}
                    </span>
                  </div>

                  <div className="mt-3 flex items-baseline justify-between text-xs">
                    <span className="font-semibold text-slate-500 dark:text-slate-400">
                      Spent:{" "}
                      <strong className="text-slate-900 dark:text-white">
                        {formatCurrency(item.spent)}
                      </strong>
                    </span>
                    <span className="font-semibold text-slate-500 dark:text-slate-400">
                      Limit:{" "}
                      <strong className="text-slate-900 dark:text-white">
                        {formatCurrency(item.monthly_limit)}
                      </strong>
                    </span>
                  </div>

                  {/* PROGRESS BAR */}
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isOver
                          ? "bg-rose-500"
                          : isWarning
                            ? "bg-amber-500"
                            : "bg-emerald-500"
                      }`}
                      style={{
                        width: `${Math.min(item.used_percentage, 100)}%`,
                      }}
                    />
                  </div>

                  <div className="mt-1.5 flex items-center justify-between text-[11px] font-semibold">
                    <span className="text-slate-500 dark:text-slate-400">
                      {item.used_percentage}% used
                    </span>
                    <span
                      className={
                        isOver
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-emerald-600 dark:text-emerald-400"
                      }
                    >
                      {isOver
                        ? `Exceeded by ${formatCurrency(Math.abs(item.remaining))}`
                        : `${formatCurrency(item.remaining)} left`}
                    </span>
                  </div>
                </div>

                {/* ACTIONS */}
                <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                  {isEditing ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="1"
                        step="0.01"
                        value={editingLimit}
                        onChange={(e) => setEditingLimit(e.target.value)}
                        className="h-8 flex-1 rounded-lg border border-violet-300 bg-white px-2.5 text-xs font-bold text-slate-900 dark:bg-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleInlineUpdate(item)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        <Check size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(item.id);
                          setEditingLimit(String(item.monthly_limit));
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      >
                        <Pencil size={12} />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-400"
                      >
                        <Trash2 size={12} />
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
