import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Handshake,
  Plus,
  ReceiptText,
  UserPlus,
  X,
} from "lucide-react";
import toast from "react-hot-toast";

import { addExpense } from "../api/expenses";
import { getCategories } from "../api/categories";
import { getAccounts } from "../api/accounts";
import {
  createSplitBill,
  createSplitContact,
  getSplitsOverview,
} from "../api/splits";
import { guessCategoryFromNote } from "../utils/smartExpenseHelper";
import { formatCurrency } from "../utils/format";
import { controlClass } from "./ui/Primitives";

const AMOUNT_PRESETS = [50, 100, 200, 500];

export default function QuickAddModal({ isOpen, onClose, initialTab = "expense" }) {
  const [tab, setTab] = useState(initialTab); // 'expense' | 'udhar'
  const [categories, setCategories] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  // Expense form
  const [expAmount, setExpAmount] = useState("");
  const [expNote, setExpNote] = useState("");
  const [expCategoryId, setExpCategoryId] = useState("");
  const [expManualCat, setExpManualCat] = useState(false);
  const [expAccountId, setExpAccountId] = useState("");
  const [expDate, setExpDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Lena-Dena (Udhar) form
  const [udharDirection, setUdharDirection] = useState("they_owe"); // 'they_owe' | 'i_owe'
  const [udharContactId, setUdharContactId] = useState("");
  const [udharAmount, setUdharAmount] = useState("");
  const [udharTitle, setUdharTitle] = useState("");
  const [udharDate, setUdharDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Inline friend create inside modal
  const [addingFriend, setAddingFriend] = useState(false);
  const [newFriendName, setNewFriendName] = useState("");
  const [savingFriend, setSavingFriend] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    Promise.all([
      getCategories().catch(() => ({ data: { data: [] } })),
      getAccounts().catch(() => ({ data: { data: { accounts: [] } } })),
      getSplitsOverview().catch(() => ({ data: { data: { contacts: [] } } })),
    ]).then(([catRes, accRes, splitRes]) => {
      if (!active) return;
      setCategories(catRes?.data?.data || []);
      const accs = accRes?.data?.data?.accounts || [];
      setAccounts(accs);
      const defAcc = accs.find((a) => a.is_default)?.id || accs[0]?.id || "";
      setExpAccountId((prev) => prev || (defAcc ? String(defAcc) : ""));
      setContacts(splitRes?.data?.data?.contacts || []);
    });
    return () => {
      active = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleExpNoteChange = (val) => {
    setExpNote(val);
    if (!expManualCat && categories.length > 0) {
      const guessed = guessCategoryFromNote(val, categories);
      if (guessed) setExpCategoryId(String(guessed.id));
    }
  };

  const handleSaveExpense = async (e) => {
    e.preventDefault();
    const num = Number(expAmount);
    if (!num || num <= 0) {
      toast.error("Enter a valid amount");
      return;
    }

    const catObj = categories.find((c) => String(c.id) === String(expCategoryId));
    const note = expNote.trim() || catObj?.name || "Quick Expense";

    try {
      setSubmitting(true);
      await addExpense({
        amount: num,
        expenseDate: expDate,
        ...(expCategoryId ? { categoryId: Number(expCategoryId) } : {}),
        ...(expAccountId ? { accountId: Number(expAccountId) } : {}),
        note,
      });
      toast.success(`Expense ${formatCurrency(num)} saved!`);
      setExpAmount("");
      setExpNote("");
      setExpCategoryId("");
      setExpManualCat(false);
      window.dispatchEvent(new CustomEvent("sf:data-updated"));
      onClose?.();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to add expense");
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickAddFriend = async () => {
    const clean = newFriendName.trim();
    if (!clean) {
      toast.error("Enter friend name");
      return;
    }
    try {
      setSavingFriend(true);
      const res = await createSplitContact({ name: clean });
      const created = res?.data?.data;
      if (created?.id) {
        setContacts((prev) => [...prev, created]);
        setUdharContactId(String(created.id));
      }
      setNewFriendName("");
      setAddingFriend(false);
      toast.success(`${clean} added!`);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not add friend");
    } finally {
      setSavingFriend(false);
    }
  };

  const handleSaveUdhar = async (e) => {
    e.preventDefault();
    const num = Number(udharAmount);
    if (!udharContactId) {
      toast.error("Select or add a friend");
      return;
    }
    if (!num || num <= 0) {
      toast.error("Enter a valid amount");
      return;
    }

    const defaultTitle =
      udharDirection === "they_owe" ? "Udhar Given" : "Udhar Taken";

    try {
      setSubmitting(true);
      await createSplitBill({
        title: udharTitle.trim() || defaultTitle,
        totalAmount: num,
        splitType: "udhar",
        contactId: Number(udharContactId),
        direction: udharDirection,
        transactionDate: udharDate,
      });
      toast.success("Lena-Dena entry saved!");
      setUdharAmount("");
      setUdharTitle("");
      window.dispatchEvent(new CustomEvent("sf:data-updated"));
      onClose?.();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to record Lena-Dena");
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[99999] flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div
        className="fixed inset-0 bg-slate-950/55 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick Add Transaction"
        className="relative z-10 w-full max-w-md overflow-hidden rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-[#0f1623] sm:rounded-2xl sm:p-6"
      >
        {/* HEADER */}
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
            Quick Entry
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick entry"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-500 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
          >
            <X size={16} />
          </button>
        </div>

        {/* MODE SWITCHER */}
        <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setTab("expense")}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition ${
              tab === "expense"
                ? "bg-white text-slate-900 shadow-sm dark:bg-indigo-600 dark:text-white"
                : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
            }`}
          >
            <ReceiptText size={14} />
            <span>Add Expense</span>
          </button>

          <button
            type="button"
            onClick={() => setTab("udhar")}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition ${
              tab === "udhar"
                ? "bg-white text-slate-900 shadow-sm dark:bg-indigo-600 dark:text-white"
                : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
            }`}
          >
            <Handshake size={14} />
            <span>Lena-Dena</span>
          </button>
        </div>

        {tab === "expense" ? (
          <form onSubmit={handleSaveExpense} className="space-y-3">
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Amount (₹) *
                </label>
                <div className="flex gap-1">
                  {AMOUNT_PRESETS.map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() =>
                        setExpAmount(String(Math.max(0, Number(expAmount || 0)) + v))
                      }
                      className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      +₹{v}
                    </button>
                  ))}
                </div>
              </div>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm font-extrabold text-slate-400">
                  ₹
                </span>
                <input
                  type="number"
                  min="1"
                  step="any"
                  autoFocus
                  placeholder="0"
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  className={`h-11 w-full pl-8 text-base ${controlClass} tabular-nums font-extrabold`}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[minmax(0,1fr)_130px]">
              <input
                type="text"
                placeholder="Note (e.g. Chai, Petrol, Uber)"
                value={expNote}
                onChange={(e) => handleExpNoteChange(e.target.value)}
                className={`h-10 w-full ${controlClass}`}
              />
              <input
                type="date"
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className={`h-10 w-full px-2.5 ${controlClass}`}
              />
            </div>

            <div className={accounts.length > 0 ? "grid grid-cols-2 gap-2.5" : ""}>
              <select
                value={expCategoryId}
                onChange={(e) => {
                  setExpCategoryId(e.target.value);
                  setExpManualCat(Boolean(e.target.value));
                }}
                className={`h-10 w-full ${controlClass}`}
              >
                <option value="">Auto / Uncategorized</option>
                {categories.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                  </option>
                ))}
              </select>

              {accounts.length > 0 && (
                <select
                  value={expAccountId}
                  onChange={(e) => setExpAccountId(e.target.value)}
                  className={`h-10 w-full ${controlClass}`}
                >
                  <option value="">No Wallet</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={String(a.id)}>
                      {a.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 disabled:opacity-60 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              <Plus size={16} />
              <span>{submitting ? "Saving..." : "Save Expense"}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleSaveUdhar} className="space-y-3">
            {/* DIRECTION */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setUdharDirection("they_owe")}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold transition ${
                  udharDirection === "they_owe"
                    ? "border-emerald-500 bg-emerald-50 text-emerald-800 dark:border-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300"
                    : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                }`}
              >
                <ArrowDownLeft size={14} />
                <span>Maine Diye (Lena)</span>
              </button>
              <button
                type="button"
                onClick={() => setUdharDirection("i_owe")}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold transition ${
                  udharDirection === "i_owe"
                    ? "border-rose-500 bg-rose-50 text-rose-800 dark:border-rose-600 dark:bg-rose-950/40 dark:text-rose-300"
                    : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                }`}
              >
                <ArrowUpRight size={14} />
                <span>Maine Liye (Dena)</span>
              </button>
            </div>

            {/* FRIEND PICKER WITH INLINE ADD */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Person / Friend *
                </label>
                <button
                  type="button"
                  onClick={() => setAddingFriend((p) => !p)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  <UserPlus size={11} />
                  {addingFriend ? "Cancel" : "+ New Friend"}
                </button>
              </div>

              {addingFriend ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Friend name (e.g. Rahul)"
                    value={newFriendName}
                    onChange={(e) => setNewFriendName(e.target.value)}
                    className={`h-10 flex-1 ${controlClass}`}
                  />
                  <button
                    type="button"
                    disabled={savingFriend}
                    onClick={handleQuickAddFriend}
                    className="rounded-xl bg-slate-900 px-3.5 text-xs font-semibold text-white dark:bg-indigo-600"
                  >
                    {savingFriend ? "..." : "Add"}
                  </button>
                </div>
              ) : (
                <select
                  value={udharContactId}
                  onChange={(e) => setUdharContactId(e.target.value)}
                  className={`h-10 w-full ${controlClass}`}
                  required
                >
                  <option value="">Select Friend...</option>
                  {contacts.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                min="1"
                step="any"
                placeholder="Amount (₹)"
                value={udharAmount}
                onChange={(e) => setUdharAmount(e.target.value)}
                className={`h-10 w-full ${controlClass} tabular-nums font-bold`}
                required
              />
              <input
                type="date"
                value={udharDate}
                onChange={(e) => setUdharDate(e.target.value)}
                className={`h-10 w-full px-2.5 ${controlClass}`}
              />
            </div>

            <input
              type="text"
              placeholder="Reason / Note (optional)"
              value={udharTitle}
              onChange={(e) => setUdharTitle(e.target.value)}
              className={`h-10 w-full ${controlClass}`}
            />

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 disabled:opacity-60 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              <Handshake size={16} />
              <span>{submitting ? "Saving..." : "Record Lena-Dena"}</span>
            </button>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}
