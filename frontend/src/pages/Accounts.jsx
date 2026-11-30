import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeftRight,
  Banknote,
  Building2,
  CreditCard,
  Pencil,
  Plus,
  Smartphone,
  Sparkles,
  Star,
  Trash2,
  Wallet,
  WalletCards,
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
import {
  createAccount,
  createTransfer,
  deleteAccount,
  deleteTransfer,
  getAccounts,
  seedStarterAccounts,
  setDefaultAccount,
  updateAccount,
} from "../api/accounts";
import { formatCurrency, formatDate } from "../utils/format";

const ACCOUNT_TYPES = [
  { value: "upi", label: "UPI / Primary", icon: Smartphone },
  { value: "bank", label: "Bank Account", icon: Building2 },
  { value: "cash", label: "Cash Wallet", icon: Banknote },
  { value: "credit_card", label: "Credit Card", icon: CreditCard },
  { value: "wallet", label: "Digital Wallet", icon: Wallet },
];

const COLOR_STYLES = {
  emerald: {
    grad: "from-emerald-500 to-green-600",
    badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
  },
  cyan: {
    grad: "from-cyan-500 to-blue-600",
    badge: "bg-cyan-100 text-cyan-700 dark:bg-cyan-950/50 dark:text-cyan-300",
  },
  violet: {
    grad: "from-violet-500 to-indigo-600",
    badge: "bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300",
  },
  amber: {
    grad: "from-amber-500 to-orange-600",
    badge: "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
  },
  rose: {
    grad: "from-rose-500 to-pink-600",
    badge: "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300",
  },
};

function getTypeMeta(type) {
  return ACCOUNT_TYPES.find((t) => t.value === type) || ACCOUNT_TYPES[1];
}

const initialAccountForm = {
  name: "",
  type: "upi",
  openingBalance: "",
  creditLimit: "",
  color: "cyan",
  isDefault: false,
};

export default function Accounts() {
  const [accounts, setAccounts] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [summary, setSummary] = useState({
    count: 0,
    total_liquid_balance: 0,
    total_credit_due: 0,
    net_worth_across_accounts: 0,
    monthly_account_spend: 0,
  });
  const [loading, setLoading] = useState(true);
  const [savingAcc, setSavingAcc] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Account form (create / edit)
  const [editingId, setEditingId] = useState(null);
  const [accountForm, setAccountForm] = useState(initialAccountForm);

  // Transfer form
  const [transferForm, setTransferForm] = useState({
    fromAccountId: "",
    toAccountId: "",
    amount: "",
    transferDate: new Date().toISOString().slice(0, 10),
    note: "",
  });
  const [savingTransfer, setSavingTransfer] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getAccounts();
      const payload = res?.data?.data || {};
      const accs = payload.accounts || [];
      setAccounts(accs);
      setTransfers(payload.transfers || []);
      setSummary(
        payload.summary || {
          count: 0,
          total_liquid_balance: 0,
          total_credit_due: 0,
          net_worth_across_accounts: 0,
          monthly_account_spend: 0,
        }
      );

      setTransferForm((prev) => {
        if (prev.fromAccountId || accs.length < 2) return prev;
        return {
          ...prev,
          fromAccountId: String(accs[0].id),
          toAccountId: String(accs[1].id),
        };
      });
    } catch (err) {
      console.error("LOAD ACCOUNTS ERROR:", err);
      toast.error(err?.response?.data?.message || "Unable to load accounts");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetAccountForm = () => {
    setEditingId(null);
    setAccountForm(initialAccountForm);
  };

  const handleSaveAccount = async (e) => {
    e.preventDefault();
    if (!accountForm.name.trim()) {
      toast.error("Account name is required");
      return;
    }

    const payload = {
      name: accountForm.name.trim(),
      type: accountForm.type,
      openingBalance: Number(accountForm.openingBalance || 0),
      creditLimit:
        accountForm.type === "credit_card" && accountForm.creditLimit
          ? Number(accountForm.creditLimit)
          : null,
      color: accountForm.color,
      isDefault: Boolean(accountForm.isDefault),
    };

    try {
      setSavingAcc(true);
      if (editingId) {
        await updateAccount(editingId, payload);
        toast.success("Account updated!");
      } else {
        await createAccount(payload);
        toast.success("Account created!");
      }
      resetAccountForm();
      await loadData();
    } catch (err) {
      console.error("SAVE ACCOUNT ERROR:", err);
      toast.error(err?.response?.data?.message || "Failed to save account");
    } finally {
      setSavingAcc(false);
    }
  };

  const handleSeedStarters = async () => {
    try {
      setSeeding(true);
      await seedStarterAccounts();
      toast.success("Starter wallets created!");
      await loadData();
    } catch (err) {
      console.error("SEED ACCOUNTS ERROR:", err);
      toast.error("Unable to create starter accounts");
    } finally {
      setSeeding(false);
    }
  };

  const handleEditAccount = (acc) => {
    setEditingId(acc.id);
    setAccountForm({
      name: acc.name || "",
      type: acc.type || "bank",
      openingBalance: String(acc.opening_balance ?? 0),
      creditLimit: acc.credit_limit ? String(acc.credit_limit) : "",
      color: acc.color || "emerald",
      isDefault: Boolean(acc.is_default),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSetDefault = async (acc) => {
    try {
      await setDefaultAccount(acc.id);
      toast.success(`${acc.name} set as default`);
      await loadData();
    } catch (err) {
      console.error("SET DEFAULT ERROR:", err);
      toast.error("Failed to set default account");
    }
  };

  const handleDeleteAccount = async (acc) => {
    if (
      !window.confirm(
        `Delete "${acc.name}"? Linked expenses and incomes will remain intact (unassigned from this wallet).`
      )
    ) {
      return;
    }
    try {
      await deleteAccount(acc.id);
      if (editingId === acc.id) resetAccountForm();
      toast.success("Account deleted");
      await loadData();
    } catch (err) {
      console.error("DELETE ACCOUNT ERROR:", err);
      toast.error(err?.response?.data?.message || "Delete failed");
    }
  };

  const handleTransferSubmit = async (e) => {
    e.preventDefault();
    if (!transferForm.fromAccountId || !transferForm.toAccountId) {
      toast.error("Select both source and destination accounts");
      return;
    }
    if (transferForm.fromAccountId === transferForm.toAccountId) {
      toast.error("Source and destination must be different");
      return;
    }
    if (!transferForm.amount || Number(transferForm.amount) <= 0) {
      toast.error("Enter a valid transfer amount");
      return;
    }

    try {
      setSavingTransfer(true);
      await createTransfer({
        fromAccountId: Number(transferForm.fromAccountId),
        toAccountId: Number(transferForm.toAccountId),
        amount: Number(transferForm.amount),
        transferDate: transferForm.transferDate,
        note: transferForm.note.trim() || null,
      });
      setTransferForm((prev) => ({
        ...prev,
        amount: "",
        note: "",
      }));
      toast.success("Transfer recorded & balances updated!");
      await loadData();
    } catch (err) {
      console.error("TRANSFER ERROR:", err);
      toast.error(err?.response?.data?.message || "Transfer failed");
    } finally {
      setSavingTransfer(false);
    }
  };

  const handleDeleteTransfer = async (id) => {
    if (!window.confirm("Reverse and delete this transfer?")) return;
    try {
      await deleteTransfer(id);
      toast.success("Transfer deleted");
      await loadData();
    } catch (err) {
      console.error("DELETE TRANSFER ERROR:", err);
      toast.error("Failed to delete transfer");
    }
  };

  return (
    <AppShell>
      {/* AMBIENT GLOW */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute left-[-120px] top-[-120px] h-[320px] w-[320px] rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="absolute bottom-[-150px] right-[-120px] h-[320px] w-[320px] rounded-full bg-emerald-400/10 blur-3xl" />
      </div>

      <div className="relative z-10 space-y-6">
        <PageHeader
          eyebrow="Payment Methods & Balances"
          title="Wallets & Accounts"
          description="Track live balances across Cash, UPI, Bank Accounts, and Credit Cards, and record transfers or card bill payments."
          actions={
            accounts.length === 0 && !loading ? (
              <button
                type="button"
                onClick={handleSeedStarters}
                disabled={seeding}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 text-xs font-bold text-white shadow-md shadow-cyan-500/20 hover:opacity-95 disabled:opacity-60"
              >
                <Sparkles size={15} />
                <span>
                  {seeding ? "Creating..." : "Create Starter Wallets"}
                </span>
              </button>
            ) : null
          }
        />

        {/* KPI SUMMARY CARDS */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-[26px] border border-emerald-100/80 bg-white/80 p-5 shadow-[0_12px_36px_rgba(16,185,129,0.08)] backdrop-blur-2xl dark:border-emerald-900/30 dark:bg-slate-900/80">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Total Liquid Balance
            </p>
            <h3 className="mt-2 text-2xl font-black text-slate-900 dark:text-white sm:text-3xl">
              {formatCurrency(summary.total_liquid_balance)}
            </h3>
            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              Cash, UPI, Bank &amp; Wallets
            </p>
          </div>

          <div className="rounded-[26px] border border-rose-100/80 bg-white/80 p-5 shadow-[0_12px_36px_rgba(244,63,94,0.08)] backdrop-blur-2xl dark:border-rose-900/30 dark:bg-slate-900/80">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Credit Card Due
            </p>
            <h3 className="mt-2 text-2xl font-black text-rose-600 dark:text-rose-400 sm:text-3xl">
              {formatCurrency(summary.total_credit_due)}
            </h3>
            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              Outstanding card payable
            </p>
          </div>

          <div className="rounded-[26px] border border-cyan-100/80 bg-white/80 p-5 shadow-[0_12px_36px_rgba(6,182,212,0.08)] backdrop-blur-2xl dark:border-cyan-900/30 dark:bg-slate-900/80">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Net Wallet Position
            </p>
            <h3 className="mt-2 text-2xl font-black text-slate-900 dark:text-white sm:text-3xl">
              {formatCurrency(summary.net_worth_across_accounts)}
            </h3>
            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              Liquid balance minus card due
            </p>
          </div>

          <div className="rounded-[26px] border border-violet-100/80 bg-white/80 p-5 shadow-[0_12px_36px_rgba(139,92,246,0.08)] backdrop-blur-2xl dark:border-violet-900/30 dark:bg-slate-900/80">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Active Wallets
            </p>
            <h3 className="mt-2 text-2xl font-black text-slate-900 dark:text-white sm:text-3xl">
              {summary.count}
            </h3>
            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              This month spend: {formatCurrency(summary.monthly_account_spend)}
            </p>
          </div>
        </div>

        {/* MAIN GRID: FORM + ACCOUNTS CARDS */}
        <div className="grid items-start gap-6 xl:grid-cols-[390px_minmax(0,1fr)]">
          {/* ADD / EDIT ACCOUNT FORM */}
          <form
            onSubmit={handleSaveAccount}
            className="relative overflow-hidden rounded-[30px] border border-cyan-200/40 bg-white/85 p-6 shadow-2xl shadow-cyan-500/5 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/85"
          >
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-cyan-200/60 bg-cyan-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-cyan-700 dark:border-cyan-900/30 dark:bg-cyan-950/30 dark:text-cyan-300">
                  <WalletCards size={12} />
                  {editingId ? "Edit Wallet" : "Add Wallet"}
                </div>
                <h2 className="mt-3 text-xl font-bold text-slate-900 dark:text-white">
                  {editingId ? "Update Account" : "New Payment Account"}
                </h2>
              </div>

              {editingId && (
                <button
                  type="button"
                  onClick={resetAccountForm}
                  className={secondaryButtonClass}
                >
                  <X size={14} />
                  Cancel
                </button>
              )}
            </div>

            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Account Name
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={accountForm.name}
                  onChange={(e) =>
                    setAccountForm((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="e.g. HDFC UPI, Cash Wallet, ICICI Card"
                  className={`${controlClass} w-full`}
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Account Type
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {ACCOUNT_TYPES.map((t) => {
                    const Icon = t.icon;
                    const active = accountForm.type === t.value;
                    return (
                      <button
                        key={t.value}
                        type="button"
                        onClick={() =>
                          setAccountForm((p) => ({ ...p, type: t.value }))
                        }
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                          active
                            ? "border-cyan-500 bg-cyan-50 text-cyan-800 dark:border-cyan-600 dark:bg-cyan-950/40 dark:text-cyan-200"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                        }`}
                      >
                        <Icon size={14} />
                        <span className="truncate">{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Opening Balance (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={accountForm.openingBalance}
                    onChange={(e) =>
                      setAccountForm((p) => ({
                        ...p,
                        openingBalance: e.target.value,
                      }))
                    }
                    placeholder="0"
                    className={`${controlClass} w-full`}
                  />
                </div>

                {accountForm.type === "credit_card" ? (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Credit Limit (₹)
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      value={accountForm.creditLimit}
                      onChange={(e) =>
                        setAccountForm((p) => ({
                          ...p,
                          creditLimit: e.target.value,
                        }))
                      }
                      placeholder="50000"
                      className={`${controlClass} w-full`}
                    />
                  </div>
                ) : (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Card Theme
                    </label>
                    <div className="flex h-10 items-center gap-2">
                      {Object.keys(COLOR_STYLES).map((col) => (
                        <button
                          key={col}
                          type="button"
                          onClick={() =>
                            setAccountForm((p) => ({ ...p, color: col }))
                          }
                          aria-label={`Color ${col}`}
                          className={`h-7 w-7 rounded-full bg-gradient-to-br ${COLOR_STYLES[col].grad} transition ${
                            accountForm.color === col
                              ? "ring-2 ring-slate-900 ring-offset-2 dark:ring-white"
                              : "opacity-70 hover:opacity-100"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/50">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Set as default payment method
                </span>
                <input
                  type="checkbox"
                  checked={accountForm.isDefault}
                  onChange={(e) =>
                    setAccountForm((p) => ({ ...p, isDefault: e.target.checked }))
                  }
                  className="h-4 w-4 accent-cyan-600"
                />
              </label>

              <button
                type="submit"
                disabled={savingAcc}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 text-sm font-semibold text-white shadow-lg shadow-cyan-500/25 transition hover:scale-[1.01] disabled:opacity-60"
              >
                <Plus size={18} />
                <span>
                  {savingAcc
                    ? "Saving..."
                    : editingId
                      ? "Save Changes"
                      : "Create Account"}
                </span>
              </button>
            </div>
          </form>

          {/* ACCOUNTS GRID + TRANSFERS */}
          <div className="space-y-6">
            {loading ? (
              <div className="rounded-[30px] border border-cyan-100/70 bg-white/70 p-6 backdrop-blur-2xl dark:border-slate-800 dark:bg-slate-950/70">
                <PanelSkeleton rows={6} />
              </div>
            ) : accounts.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-[30px] border border-dashed border-cyan-200/70 bg-white/75 px-6 py-16 text-center dark:border-cyan-900/30 dark:bg-slate-900/70">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/20">
                  <WalletCards size={28} />
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  No payment accounts yet
                </h3>
                <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
                  Add your Cash wallet, UPI/Bank accounts, and Credit Cards to automatically track real balances on every income &amp; expense.
                </p>
                <button
                  type="button"
                  onClick={handleSeedStarters}
                  disabled={seeding}
                  className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-md"
                >
                  <Sparkles size={15} />
                  {seeding
                    ? "Setting up..."
                    : "Create Starter Pack (UPI + Cash + Card)"}
                </button>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {accounts.map((acc) => {
                  const typeMeta = getTypeMeta(acc.type);
                  const TypeIcon = typeMeta.icon;
                  const style = COLOR_STYLES[acc.color] || COLOR_STYLES.emerald;
                  const isCard = acc.type === "credit_card";

                  return (
                    <div
                      key={acc.id}
                      className="relative overflow-hidden rounded-[26px] border border-slate-200/80 bg-white/85 p-5 shadow-sm transition hover:shadow-lg dark:border-slate-800 dark:bg-slate-900/85"
                    >
                      <div
                        className={`absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r ${style.grad}`}
                      />

                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${style.grad} text-white shadow-md`}
                          >
                            <TypeIcon size={20} />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <h3 className="truncate text-base font-bold text-slate-900 dark:text-white">
                                {acc.name}
                              </h3>
                              {acc.is_default && (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                                  <Star size={10} className="fill-current" />
                                  Default
                                </span>
                              )}
                            </div>
                            <span
                              className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${style.badge}`}
                            >
                              {typeMeta.label}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          {!acc.is_default && (
                            <button
                              type="button"
                              onClick={() => handleSetDefault(acc)}
                              title="Set as default"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-amber-600 dark:border-slate-700 dark:bg-slate-800"
                            >
                              <Star size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleEditAccount(acc)}
                            title="Edit account"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-cyan-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteAccount(acc)}
                            title="Delete account"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-400"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      <div className="mt-4">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          {isCard ? "Outstanding Due" : "Available Balance"}
                        </p>
                        <p
                          className={`mt-1 text-2xl font-black ${
                            isCard && acc.outstanding_due > 0
                              ? "text-rose-600 dark:text-rose-400"
                              : acc.current_balance < 0
                                ? "text-rose-600 dark:text-rose-400"
                                : "text-slate-900 dark:text-white"
                          }`}
                        >
                          {isCard
                            ? formatCurrency(acc.outstanding_due)
                            : formatCurrency(acc.current_balance)}
                        </p>
                      </div>

                      {isCard && acc.credit_limit > 0 && (
                        <div className="mt-3 space-y-1">
                          <div className="flex justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            <span>Limit: {formatCurrency(acc.credit_limit)}</span>
                            <span>
                              Avail: {formatCurrency(acc.available_credit)} ({acc.utilization_percentage}%)
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div
                              className={`h-full rounded-full ${
                                acc.utilization_percentage >= 80
                                  ? "bg-rose-500"
                                  : acc.utilization_percentage >= 50
                                    ? "bg-amber-500"
                                    : "bg-violet-500"
                              }`}
                              style={{
                                width: `${Math.min(acc.utilization_percentage, 100)}%`,
                              }}
                            />
                          </div>
                        </div>
                      )}

                      <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                        <div>
                          <span className="text-[10px] font-bold uppercase text-slate-400">
                            Month Inflow
                          </span>
                          <p className="font-bold text-emerald-600 dark:text-emerald-400">
                            +{formatCurrency(acc.monthly_income)}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] font-bold uppercase text-slate-400">
                            Month Spent
                          </span>
                          <p className="font-bold text-rose-600 dark:text-rose-400">
                            -{formatCurrency(acc.monthly_spent)}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* TRANSFERS & CARD BILL PAYMENT */}
            {accounts.length >= 2 && (
              <section className="rounded-[30px] border border-slate-200/80 bg-white/85 p-5 shadow-sm backdrop-blur-xl sm:p-6 dark:border-slate-800 dark:bg-slate-900/85">
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md">
                    <ArrowLeftRight size={18} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      Transfer Funds / Pay Card Bill
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Move money between accounts (e.g. Bank to Cash ATM withdrawal or Bank to Credit Card bill)
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={handleTransferSubmit}
                  className="grid gap-3 rounded-2xl border border-slate-200/70 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-5 dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <select
                    value={transferForm.fromAccountId}
                    onChange={(e) =>
                      setTransferForm((p) => ({
                        ...p,
                        fromAccountId: e.target.value,
                      }))
                    }
                    className={`h-10 rounded-xl ${controlClass}`}
                    required
                  >
                    <option value="">From Account</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={String(a.id)}>
                        From: {a.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={transferForm.toAccountId}
                    onChange={(e) =>
                      setTransferForm((p) => ({
                        ...p,
                        toAccountId: e.target.value,
                      }))
                    }
                    className={`h-10 rounded-xl ${controlClass}`}
                    required
                  >
                    <option value="">To Account</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={String(a.id)}>
                        To: {a.name}
                      </option>
                    ))}
                  </select>

                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    placeholder="Amount (₹)"
                    value={transferForm.amount}
                    onChange={(e) =>
                      setTransferForm((p) => ({ ...p, amount: e.target.value }))
                    }
                    className={`h-10 rounded-xl ${controlClass}`}
                    required
                  />

                  <input
                    type="date"
                    value={transferForm.transferDate}
                    onChange={(e) =>
                      setTransferForm((p) => ({
                        ...p,
                        transferDate: e.target.value,
                      }))
                    }
                    className={`h-10 rounded-xl ${controlClass}`}
                    required
                  />

                  <button
                    type="submit"
                    disabled={savingTransfer}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-4 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
                  >
                    <ArrowLeftRight size={14} />
                    {savingTransfer ? "Sending..." : "Transfer"}
                  </button>

                  <input
                    type="text"
                    placeholder="Optional note (e.g. ATM cash withdrawal / Credit card bill)"
                    value={transferForm.note}
                    onChange={(e) =>
                      setTransferForm((p) => ({ ...p, note: e.target.value }))
                    }
                    className={`h-10 rounded-xl sm:col-span-2 lg:col-span-5 ${controlClass}`}
                  />
                </form>

                {/* RECENT TRANSFERS */}
                {transfers.length > 0 && (
                  <div className="mt-4 space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Recent Transfers
                    </p>
                    {transfers.slice(0, 6).map((tr) => (
                      <div
                        key={tr.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-white px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-slate-800 dark:text-slate-200">
                            {tr.from_account_name}
                          </span>{" "}
                          <span className="text-slate-400">→</span>{" "}
                          <span className="font-bold text-emerald-700 dark:text-emerald-300">
                            {tr.to_account_name}
                          </span>
                          <span className="ml-2 text-slate-400">
                            • {formatDate(tr.transfer_date)}
                          </span>
                          {tr.note && (
                            <p className="text-[11px] text-slate-500">{tr.note}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-black text-slate-900 dark:text-white">
                            {formatCurrency(tr.amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteTransfer(tr.id)}
                            className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                            title="Reverse transfer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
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
