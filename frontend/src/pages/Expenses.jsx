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

    const onGlobalUpdate = () => fetchExpenses();
    window.addEventListener("sf:data-updated", onGlobalUpdate);

    return () => {
      mounted = false;
      window.removeEventListener("sf:data-updated", onGlobalUpdate);
    };
  }, [fetchExpenses]);

  return (
    <AppShell>
      <div className="space-y-5">
        {/* HEADER */}
        <PageHeader
          eyebrow="Expense Management"
          title="Expenses"
          description="Track, manage, search, and organize every transaction with a clear financial ledger."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/90 p-1 dark:border-slate-800 dark:bg-slate-900">
                <input
                  type="month"
                  value={statementMonth}
                  onChange={(e) => setStatementMonth(e.target.value)}
                  className={`h-8 rounded-lg border-0 bg-transparent px-2 text-xs ${controlClass}`}
                  title="Select month for PDF statement"
                />
                <MonthlyPdfButton
                  month={statementMonth}
                  label="PDF Report"
                  compact
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowImportModal(true)}
                className={secondaryButtonClass}
              >
                <Upload size={15} />
                <span>Import CSV</span>
              </button>
            </div>
          }
        />

        {/* CONTENT */}
        <div className="grid items-start gap-5 lg:grid-cols-[360px_minmax(0,1fr)] xl:grid-cols-[400px_minmax(0,1fr)]">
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
              <PanelSkeleton rows={8} />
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