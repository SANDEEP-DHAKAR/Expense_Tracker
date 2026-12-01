import { useMemo, useRef, useState } from "react";
import { Camera, Loader2, Plus, RotateCw, Sparkles, Wallet, Wand2 } from "lucide-react";
import toast from "react-hot-toast";

import { useDashboard } from "../../context/DashboardContextValue";
import { addExpense } from "../../api/expenses";
import {
  compressAndReadReceiptFile,
  parseUpiOrBillText,
  scanReceiptImageWithOcr,
} from "../../utils/receiptHelper";
import {
  getFrequentExpenses,
  guessCategoryFromNote,
} from "../../utils/smartExpenseHelper";
import { formatCurrency } from "../../utils/format";
import { controlClass } from "../ui/Primitives";

const QUICK_SUGGESTIONS = [
  { label: "Food 🍔", note: "Food & Dining", keyword: "food" },
  { label: "Fuel ⛽", note: "Fuel / Petrol", keyword: "fuel" },
  { label: "Grocery 🛒", note: "Groceries", keyword: "grocer" },
  { label: "Bills 💡", note: "Utility Bills", keyword: "bill" },
];

const AMOUNT_PRESETS = [50, 100, 200, 500];

export default function AddExpenseQuick() {
  const { refresh, categories = [], expenses = [], summary } = useDashboard();
  const accounts = summary?.accounts?.items || [];
  const defaultAccountId =
    accounts.find((a) => a.is_default)?.id || accounts[0]?.id || "";

  const [amount, setAmount] = useState("");
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [manualCategory, setManualCategory] = useState(false);
  const [accountId, setAccountId] = useState(null);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(false);

  const ocrInputRef = useRef(null);
  const [showSmsBox, setShowSmsBox] = useState(false);
  const [smsText, setSmsText] = useState("");
  const [scanningOcr, setScanningOcr] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [attachedReceipt, setAttachedReceipt] = useState(null);

  const effectiveAccountId =
    accountId !== null ? accountId : defaultAccountId ? String(defaultAccountId) : "";

  const frequentItems = useMemo(
    () => getFrequentExpenses(expenses, 4),
    [expenses]
  );

  const handleNoteChange = (nextNote) => {
    setTitle(nextNote);
    if (!manualCategory && categories.length > 0) {
      const guessed = guessCategoryFromNote(nextNote, categories);
      if (guessed) {
        setCategoryId(String(guessed.id));
      }
    }
  };

  const handleAddPresetAmount = (delta) => {
    const current = Number(amount || 0);
    setAmount(String(Math.max(0, current) + delta));
  };

  const applyParsedData = (parsed, source) => {
    if (!parsed || parsed.matchedFields === 0) {
      toast.error(`Could not detect details from ${source}`);
      return false;
    }
    if (parsed.note) setTitle(parsed.note);
    if (parsed.amount) setAmount(parsed.amount);
    if (parsed.expenseDate) setDate(parsed.expenseDate);
    if (parsed.categoryId) {
      setCategoryId(String(parsed.categoryId));
      setManualCategory(true);
    }
    if (parsed.accountId) setAccountId(String(parsed.accountId));
    toast.success(`Auto-filled ${parsed.matchedFields} field(s) from ${source}`);
    return true;
  };

  const handleQuickOcrFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    try {
      setScanningOcr(true);
      setOcrProgress(0);
      const prepared = await compressAndReadReceiptFile(file);
      if (prepared.mimeType === "application/pdf") {
        toast.error("Quick OCR supports JPG, PNG, or WEBP images");
        return;
      }
      setAttachedReceipt(prepared);
      const { text } = await scanReceiptImageWithOcr(prepared.dataUrl, {
        onProgress: (p) => setOcrProgress(p),
      });
      if (!text) {
        toast.error("No readable text found in image");
        return;
      }
      const parsed = parseUpiOrBillText(text, categories, accounts);
      applyParsedData(parsed, "receipt scan");
    } catch (err) {
      toast.error(err?.message || "Failed to scan receipt");
    } finally {
      setScanningOcr(false);
      setOcrProgress(0);
    }
  };

  const handleQuickParseSms = () => {
    if (!smsText.trim()) {
      toast.error("Paste a UPI or Bank SMS first");
      return;
    }
    const parsed = parseUpiOrBillText(smsText, categories, accounts);
    if (applyParsedData(parsed, "SMS")) {
      setShowSmsBox(false);
      setSmsText("");
    }
  };

  const handleSuggestionClick = (suggestion) => {
    setTitle(suggestion.note);
    if (categories?.length) {
      const match = categories.find((cat) =>
        cat.name.toLowerCase().includes(suggestion.keyword)
      );
      if (match) {
        setCategoryId(String(match.id));
        setManualCategory(false);
      }
    }
  };

  const handleFrequentClick = (item) => {
    setAmount(String(item.amount));
    setTitle(item.note);
    if (item.categoryId) {
      setCategoryId(item.categoryId);
      setManualCategory(true);
    }
    if (item.accountId) {
      setAccountId(item.accountId);
    }
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();

    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      toast.error("Please enter a valid expense amount");
      return;
    }

    const selectedCategory = categories.find(
      (c) => String(c.id) === String(categoryId)
    );
    const resolvedNote =
      title.trim() || selectedCategory?.name || "Quick Expense";

    try {
      setLoading(true);
      await addExpense({
        amount: numAmount,
        expenseDate: date,
        ...(categoryId ? { categoryId: Number(categoryId) } : {}),
        ...(effectiveAccountId ? { accountId: Number(effectiveAccountId) } : {}),
        ...(attachedReceipt ? { receipt: attachedReceipt } : {}),
        note: resolvedNote,
      });

      toast.success(`Saved ${formatCurrency(numAmount)}!`);
      setTitle("");
      setAmount("");
      setCategoryId("");
      setManualCategory(false);
      setAttachedReceipt(null);
      setDate(new Date().toISOString().slice(0, 10));
      await refresh?.();
    } catch (err) {
      console.error("QUICK ADD ERROR:", err);
      toast.error(err?.response?.data?.message || "Failed to add expense");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      id="quick-add-expense"
      className="sf-card relative flex h-full flex-col justify-between overflow-hidden p-5 sm:p-6"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-indigo-600 via-blue-600 to-slate-800 opacity-90" />
      <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-indigo-500/[0.06] blur-2xl" />

      <div className="relative">
        {/* HEADER */}
        <div className="mb-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 to-indigo-900 text-white shadow-sm ring-1 ring-slate-900/10 dark:from-indigo-600 dark:to-indigo-500">
              <Wallet size={18} />
            </div>

            <div>
              <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                Quick Add Expense
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                3-second amount-first entry
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              ref={ocrInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleQuickOcrFile}
              className="hidden"
            />
            <button
              type="button"
              disabled={scanningOcr}
              onClick={() => ocrInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200/80 bg-indigo-50/90 px-2.5 py-1.5 text-[11px] font-bold text-indigo-700 shadow-sm transition hover:bg-indigo-100 disabled:opacity-60 dark:border-indigo-800/60 dark:bg-indigo-950/50 dark:text-indigo-300"
              title="Scan bill or UPI screenshot using OCR"
            >
              {scanningOcr ? (
                <>
                  <Loader2 size={11} className="animate-spin" />
                  {ocrProgress}%
                </>
              ) : (
                <>
                  <Camera size={11} />
                  Scan
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowSmsBox((p) => !p)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              <Wand2 size={11} />
              SMS
            </button>
          </div>
        </div>

        {/* FREQUENT REPEAT CHIPS OR QUICK SUGGESTIONS */}
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          {frequentItems.length > 0 ? (
            <>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <RotateCw size={10} />
                Repeat:
              </span>
              {frequentItems.map((item) => (
                <button
                  key={`${item.note}-${item.amount}`}
                  type="button"
                  onClick={() => handleFrequentClick(item)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-indigo-700 dark:hover:text-indigo-300"
                >
                  {item.note} • {formatCurrency(item.amount)}
                </button>
              ))}
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <Sparkles size={10} />
                Quick:
              </span>
              {QUICK_SUGGESTIONS.map((sug) => (
                <button
                  key={sug.label}
                  type="button"
                  onClick={() => handleSuggestionClick(sug)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                >
                  {sug.label}
                </button>
              ))}
            </>
          )}
        </div>

        {showSmsBox && (
          <div className="mb-3 rounded-xl border border-indigo-200/80 bg-indigo-50/50 p-2.5 dark:border-indigo-900/40 dark:bg-indigo-950/20">
            <textarea
              rows={2}
              value={smsText}
              onChange={(e) => setSmsText(e.target.value)}
              placeholder="Paste bank/UPI SMS here to auto-fill..."
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            <div className="mt-1.5 flex justify-end">
              <button
                type="button"
                onClick={handleQuickParseSms}
                className="rounded-lg bg-slate-900 px-3 py-1 text-[11px] font-bold text-white hover:bg-slate-800 dark:bg-indigo-600"
              >
                Auto-Fill
              </button>
            </div>
          </div>
        )}

        {attachedReceipt && (
          <div className="mb-3 flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-1.5 text-xs font-semibold text-indigo-800 dark:border-indigo-900/40 dark:bg-indigo-950/30 dark:text-indigo-300">
            <span className="truncate">Receipt: {attachedReceipt.fileName}</span>
            <button
              type="button"
              onClick={() => setAttachedReceipt(null)}
              className="ml-2 text-rose-600 hover:underline"
            >
              Remove
            </button>
          </div>
        )}
      </div>

      {/* AMOUNT-FIRST FORM CONTROLS */}
      <form onSubmit={handleSubmit} className="relative space-y-3">
        {/* 1. SCULPTED AMOUNT SPOTLIGHT + QUICK PRESET PILLS */}
        <div className="sf-subcard p-3 transition focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-500/15 dark:focus-within:border-indigo-600">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Amount (₹) *
            </label>
            <div className="flex items-center gap-1">
              {AMOUNT_PRESETS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => handleAddPresetAmount(val)}
                  className="rounded-md border border-slate-200/80 bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-600 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-indigo-700 dark:hover:bg-indigo-950/50 dark:hover:text-indigo-300"
                >
                  +₹{val}
                </button>
              ))}
            </div>
          </div>
          <div className="relative flex items-center rounded-xl border border-slate-200/90 bg-white px-3 dark:border-slate-700/80 dark:bg-slate-950/80">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-sm font-extrabold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
              ₹
            </span>
            <input
              id="quick-add-amount"
              type="number"
              min="1"
              step="any"
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="tabular-nums h-11 w-full bg-transparent pl-2.5 text-xl font-extrabold text-slate-900 outline-none placeholder:text-slate-300 dark:text-white dark:placeholder:text-slate-600"
              required
            />
          </div>
        </div>

        {/* 2. NOTE (AUTO-GUESSES CATEGORY) & DATE */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[minmax(0,1fr)_135px]">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Note <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="quick-add-note"
              type="text"
              placeholder="e.g. Chai, Petrol, Blinkit..."
              value={title}
              onChange={(e) => handleNoteChange(e.target.value)}
              className={`h-10 w-full ${controlClass}`}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`h-10 w-full px-2.5 ${controlClass}`}
            />
          </div>
        </div>

        {/* 3. CATEGORY (AUTO-DETECTED / OPTIONAL) & PAYMENT MODE */}
        <div className={accounts.length > 0 ? "grid grid-cols-2 gap-2.5" : ""}>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Category <span className="font-normal text-slate-400">(auto)</span>
            </label>
            <select
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setManualCategory(Boolean(e.target.value));
              }}
              className={`h-10 w-full ${controlClass}`}
            >
              <option value="">Auto / Uncategorized</option>
              {categories.map((cat) => (
                <option key={cat.id} value={String(cat.id)}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {accounts.length > 0 && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Wallet
              </label>
              <select
                value={effectiveAccountId}
                onChange={(e) => setAccountId(e.target.value)}
                className={`h-10 w-full ${controlClass}`}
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
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-slate-900 to-indigo-900 px-4 text-sm font-semibold text-white shadow-sm transition hover:from-slate-800 hover:to-indigo-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 dark:from-indigo-600 dark:to-indigo-500 dark:hover:from-indigo-500 dark:hover:to-indigo-400"
        >
          <Plus size={16} />
          <span>{loading ? "Saving..." : "Save Expense"}</span>
        </button>
      </form>
    </section>
  );
}
