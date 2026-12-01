import { useEffect, useMemo, useState } from "react";
import { Check, Loader2, Pencil, X } from "lucide-react";
import toast from "react-hot-toast";
import { setBudget } from "../api/budgets";
import { formatCurrency } from "../utils/format";

export default function BudgetProgress({ spent = 0, budget = 0, onUpdate }) {
  const [isEditing, setIsEditing] = useState(false);
  const [newBudget, setNewBudget] = useState(budget || "");
  const [loading, setLoading] = useState(false);
  const [daysLeftInMonth] = useState(() => {
    const now = new Date();
    const totalDays = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    return Math.max(totalDays - now.getDate() + 1, 1);
  });

  useEffect(() => {
    if (!isEditing) setNewBudget(budget || "");
  }, [budget, isEditing]);

  const percent = useMemo(() => {
    if (!budget || Number(budget) <= 0) return 0;
    return Math.min((Number(spent) / Number(budget)) * 100, 100);
  }, [spent, budget]);

  const remainingAmount = Math.max(Number(budget) - Number(spent), 0);
  const dailySafeLimit =
    Number(budget) > 0 ? Math.round(remainingAmount / daysLeftInMonth) : 0;

  const statusTone =
    percent >= 100
      ? "bg-gradient-to-r from-rose-500 to-rose-600"
      : percent >= 80
        ? "bg-gradient-to-r from-amber-500 to-orange-500"
        : "bg-gradient-to-r from-indigo-600 to-blue-500";

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    const amount = Number(newBudget);

    if (!amount || amount <= 0) {
      toast.error("Enter a valid monthly budget");
      return;
    }

    try {
      setLoading(true);
      const currentMonth = new Date().toISOString().slice(0, 7);
      await setBudget({ monthly_limit: amount, month: currentMonth });
      setIsEditing(false);
      toast.success("Budget updated successfully!");
      await onUpdate?.();
    } catch (err) {
      console.error("Failed to update budget:", err);
      toast.error(err.response?.data?.message || "Failed to update budget");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="sf-subcard p-4">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
            Budget Usage
          </p>
          <p className="tabular-nums mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {formatCurrency(spent)} spent of {formatCurrency(budget)}
          </p>
        </div>

        {!isEditing ? (
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Pencil size={11} />
            Edit
          </button>
        ) : (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleSave}
              disabled={loading}
              className="inline-flex h-7 items-center gap-1 rounded-lg bg-slate-900 px-2.5 text-[11px] font-bold text-white transition hover:bg-slate-800 disabled:opacity-60 dark:bg-indigo-600"
            >
              {loading ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
              <span>Save</span>
            </button>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              disabled={loading}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
            >
              <X size={12} />
            </button>
          </div>
        )}
      </div>

      {isEditing ? (
        <form onSubmit={handleSave} className="mb-3 flex items-center gap-2">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs font-bold text-slate-400">
              ₹
            </span>
            <input
              type="number"
              min="1"
              autoFocus
              value={newBudget}
              onChange={(event) => setNewBudget(event.target.value)}
              className="tabular-nums h-9 w-full rounded-xl border border-indigo-400 bg-white pl-7 pr-3 text-xs font-bold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-indigo-600 dark:bg-slate-950 dark:text-white"
              placeholder="Enter monthly budget"
            />
          </div>
        </form>
      ) : null}

      <div className="mb-2.5 flex items-end justify-between gap-3">
        <div>
          <span className="tabular-nums text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {Math.round(percent)}%
          </span>
          {Number(budget) > 0 && (
            <p className="tabular-nums mt-0.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
              Safe pace: {formatCurrency(dailySafeLimit)}/day
            </p>
          )}
        </div>
        <span className="tabular-nums text-xs font-semibold text-slate-600 dark:text-slate-300">
          {formatCurrency(remainingAmount)} left
        </span>
      </div>

      <div className="relative h-2.5 overflow-hidden rounded-full bg-slate-200/85 dark:bg-slate-800">
        <div
          className={`h-full rounded-full transition-all duration-500 ${statusTone}`}
          style={{ width: `${percent}%` }}
        />
        <span
          title="80% Warning Threshold"
          className="pointer-events-none absolute inset-y-0 left-[80%] w-[2px] bg-slate-400/50 dark:bg-slate-500/50"
        />
      </div>
    </div>
  );
}
