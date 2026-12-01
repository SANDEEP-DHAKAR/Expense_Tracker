import { useCallback, useEffect, useState } from "react";
import { Upload } from "lucide-react";
import toast from "react-hot-toast";

import AppShell from "../components/AppShell";
import AddExpense from "../components/AddExpense";
import ExpenseList from "../components/ExpenseList";
import ImportExpensesModal from "../components/ImportExpensesModal";
import MonthlyPdfButton from "../components/MonthlyPdfButton";

import { PanelSkeleton } from "../components/ui/Skeleton";
import {
  PageHeader,
  controlClass,
  secondaryButtonClass,
} from "../components/ui/Primitives";

import { getAccounts } from "../api/accounts";
import { getCategories } from "../api/categories";
import { getExpenses } from "../api/expenses";

export default function Expenses() {
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showImportModal, setShowImportModal] = useState(false);
  const [statementMonth, setStatementMonth] = useState(() =>
    new Date().toISOString().slice(0, 7)
  );

  // FETCH DATA (safe + optimized)
  const fetchExpenses = useCallback(async () => {
    setLoading(true);

    try {
      const [expenseRes, categoryRes, accountRes] = await Promise.all([
        getExpenses({ limit: 1000 }),
        getCategories(),
        getAccounts().catch(() => ({ data: { data: { accounts: [] } } })),
      ]);

      setExpenses(expenseRes?.data?.data || []);
      setCategories(categoryRes?.data?.data || []);
      setAccounts(accountRes?.data?.data?.accounts || []);
    } catch (err) {
      console.error("FETCH EXPENSES ERROR:", err);

      toast.error(
        err?.response?.data?.message || "Unable to load expenses"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // INITIAL LOAD
  useEffect(() => {
    let mounted = true;

    const loadData = async () => {
      setLoading(true);
      try {
        const [expenseRes, categoryRes, accountRes] = await Promise.all([
          getExpenses({ limit: 1000 }),
          getCategories(),
          getAccounts().catch(() => ({ data: { data: { accounts: [] } } })),
        ]);

        if (!mounted) return;
        setExpenses(expenseRes?.data?.data || []);
        setCategories(categoryRes?.data?.data || []);
        setAccounts(accountRes?.data?.data?.accounts || []);
      } catch (err) {
        if (mounted) {
          toast.error(
            err?.response?.data?.message || "Unable to load expenses"
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadData();

    return () => {
      mounted = false;
    };
  }, []);

  return (
    <AppShell>
      {/* PREMIUM BACKGROUND */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute left-[-120px] top-[-120px] h-[320px] w-[320px] rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="absolute bottom-[-150px] right-[-120px] h-[320px] w-[320px] rounded-full bg-green-400/10 blur-3xl" />
        <div className="absolute left-1/2 top-1/3 h-[240px] w-[240px] -translate-x-1/2 rounded-full bg-lime-400/5 blur-3xl" />
      </div>

      <div className="relative z-10 space-y-6">
        {/* HEADER */}
        <PageHeader
          eyebrow="Expense Management"
          title="Expenses"
          description="Track, manage, search, and organize every transaction with a premium experience."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-2xl border border-slate-200/80 bg-white/80 p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
                <input
                  type="month"
                  value={statementMonth}
                  onChange={(e) => setStatementMonth(e.target.value)}
                  className={`h-8 rounded-xl border-0 bg-transparent px-2 text-xs ${controlClass}`}
                  title="Select month for PDF statement"
                />
                <MonthlyPdfButton
                  month={statementMonth}
                  label="PDF Report"
                  compact
                  className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white transition hover:bg-emerald-500 disabled:opacity-60"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowImportModal(true)}
                className={`${secondaryButtonClass} border-emerald-200/80 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900/40 dark:text-emerald-300`}
              >
                <Upload size={15} />
                <span>Import CSV</span>
              </button>
            </div>
          }
        />

        {/* CONTENT */}
        <div className="grid items-start gap-6 xl:grid-cols-[380px_minmax(0,1fr)] 2xl:grid-cols-[420px_minmax(0,1fr)]">
          {/* ADD EXPENSE */}
          <div className="w-full">
            <AddExpense
              refresh={fetchExpenses}
              categories={categories}
              accounts={accounts}
              compact
            />
          </div>

          {/* LIST / SKELETON */}
          <div className="min-w-0">
            {loading ? (
              <div className="overflow-hidden rounded-[30px] border border-emerald-100/70 bg-white/70 p-6 shadow-[0_20px_80px_rgba(16,185,129,0.08)] backdrop-blur-2xl dark:border-emerald-900/30 dark:bg-slate-950/70">
                <PanelSkeleton rows={8} />
              </div>
            ) : (
              <ExpenseList
                expenses={expenses}
                categories={categories}
                accounts={accounts}
                refresh={fetchExpenses}
              />
            )}
          </div>
        </div>
      </div>

      <ImportExpensesModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        categories={categories}
        accounts={accounts}
        onImported={fetchExpenses}
      />
    </AppShell>
  );
}