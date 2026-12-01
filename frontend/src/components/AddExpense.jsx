import { useEffect, useRef, useState } from "react";

import {
  Camera,
  FileText,
  Loader2,
  Paperclip,
  Plus,
  ScanLine,
  Sparkles,
  Trash2,
  Wallet,
  Wand2,
} from "lucide-react";

import toast from "react-hot-toast";

import { addExpense } from "../api/expenses";
import { getCategories } from "../api/categories";

import { controlClass } from "./ui/Primitives";
import {
  compressAndReadReceiptFile,
  formatFileSize,
  parseUpiOrBillText,
  scanReceiptImageWithOcr,
} from "../utils/receiptHelper";
import { guessCategoryFromNote } from "../utils/smartExpenseHelper";

export default function AddExpense({
  refresh,
  categories: providedCategories,
  accounts = [],
  compact = false,
}) {
  const defaultAccountId =
    accounts.find((a) => a.is_default)?.id || accounts[0]?.id || "";

  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(
    () => new Date().toISOString().slice(0, 10)
  );

  const [categoryId, setCategoryId] =
    useState("");
  const [manualCategory, setManualCategory] = useState(false);
  const [accountId, setAccountId] = useState(null);

  const effectiveAccountId =
    accountId !== null ? accountId : defaultAccountId ? String(defaultAccountId) : "";

  const [categories, setCategories] =
    useState(providedCategories || []);

  const [loading, setLoading] =
    useState(false);

  const fileInputRef = useRef(null);
  const ocrInputRef = useRef(null);
  const [receipt, setReceipt] = useState(null);
  const [processingReceipt, setProcessingReceipt] = useState(false);
  const [scanningOcr, setScanningOcr] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrPreviewText, setOcrPreviewText] = useState("");
  const [showSmsParser, setShowSmsParser] = useState(false);
  const [smsText, setSmsText] = useState("");

  useEffect(() => {
    if (providedCategories) {
      setCategories(providedCategories);
      return;
    }

    const fetchCategories = async () => {
      try {
        const res = await getCategories();

        setCategories(
          res?.data?.data || []
        );
      } catch (err) {
        console.error(
          "FETCH CATEGORIES ERROR:",
          err?.response?.data ||
            err.message
        );

        toast.error(
          "Could not load categories"
        );
      }
    };

    fetchCategories();
  }, [providedCategories]);

  const handleReceiptSelect = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    try {
      setProcessingReceipt(true);
      const prepared = await compressAndReadReceiptFile(file);
      setReceipt(prepared);
      toast.success("Receipt ready to attach");
    } catch (err) {
      toast.error(err?.message || "Could not process receipt file");
    } finally {
      setProcessingReceipt(false);
    }
  };

  const applyParsedFields = (parsed, sourceLabel = "text") => {
    if (!parsed || parsed.matchedFields === 0) {
      toast.error(`Could not detect amount or merchant in this ${sourceLabel}`);
      return false;
    }

    if (parsed.note) setTitle(parsed.note);
    if (parsed.amount) setAmount(parsed.amount);
    if (parsed.expenseDate) setDate(parsed.expenseDate);
    if (parsed.categoryId) setCategoryId(parsed.categoryId);
    if (parsed.accountId) setAccountId(parsed.accountId);

    toast.success(`Auto-filled ${parsed.matchedFields} field(s) from ${sourceLabel}`);
    return true;
  };

  const runOcrOnReceiptData = async (receiptObj) => {
    if (!receiptObj?.dataUrl || receiptObj.mimeType === "application/pdf") {
      toast.error("OCR works on JPG, PNG, or WEBP bill/UPI images");
      return;
    }

    try {
      setScanningOcr(true);
      setOcrProgress(0);
      const { text, confidence } = await scanReceiptImageWithOcr(
        receiptObj.dataUrl,
        {
          onProgress: (pct) => setOcrProgress(pct),
        }
      );

      setOcrPreviewText(text);
      if (!text) {
        toast.error("No readable text found in this image");
        return;
      }

      const parsed = parseUpiOrBillText(text, categories, accounts);
      const ok = applyParsedFields(parsed, `bill scan (${confidence}% conf.)`);
      if (!ok) {
        setSmsText(text);
        setShowSmsParser(true);
      }
    } catch (err) {
      console.error("OCR SCAN ERROR:", err);
      toast.error(err?.message || "Could not scan receipt image");
    } finally {
      setScanningOcr(false);
      setOcrProgress(0);
    }
  };

  const handleOcrFileSelect = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    try {
      setProcessingReceipt(true);
      const prepared = await compressAndReadReceiptFile(file);
      setReceipt(prepared);
      setProcessingReceipt(false);
      await runOcrOnReceiptData(prepared);
    } catch (err) {
      setProcessingReceipt(false);
      toast.error(err?.message || "Could not process receipt file");
    }
  };

  const handleParseSms = () => {
    if (!smsText.trim()) {
      toast.error("Paste a UPI or Bank SMS message first");
      return;
    }

    const parsed = parseUpiOrBillText(smsText, categories, accounts);
    if (applyParsedFields(parsed, "SMS/text")) {
      setShowSmsParser(false);
    }
  };

  const handleAdd = async (event) => {
    event?.preventDefault();

    if (!amount || !date) {
      toast.error("Please enter expense amount and date");
      return;
    }

    if (Number(amount) <= 0) {
      toast.error("Amount must be greater than 0");
      return;
    }

    const selectedCategory = categories.find(
      (c) => String(c.id) === String(categoryId)
    );
    const resolvedNote =
      title.trim() || selectedCategory?.name || "Expense";

    try {
      setLoading(true);

      await addExpense({
        amount: Number(amount),
        expenseDate: date,
        ...(categoryId ? { categoryId: Number(categoryId) } : {}),
        ...(effectiveAccountId ? { accountId: Number(effectiveAccountId) } : {}),
        ...(receipt ? { receipt } : {}),
        note: resolvedNote,
      });

      setTitle("");
      setAmount("");
      setDate(
        new Date()
          .toISOString()
          .slice(0, 10)
      );

      setCategoryId("");
      setManualCategory(false);
      setReceipt(null);
      setSmsText("");
      setOcrPreviewText("");

      toast.success(
        "Expense added successfully"
      );

      await refresh?.();
    } catch (err) {
      console.error(
        "ADD ERROR:",
        err?.response?.data ||
          err.message
      );

      toast.error(
        err?.response?.data?.message ||
          "Failed to add expense"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleAdd}
      className={`sf-card p-5 sm:p-6 ${
        compact ? "" : "mt-5"
      }`}
    >
      {/* HEADER */}
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
            <Sparkles size={11} />
            Quick Add
          </div>

          <h2 className="mt-2.5 text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Add Expense
          </h2>

          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Capture transactions instantly
          </p>
        </div>

        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm dark:bg-indigo-600">
          <Wallet size={19} />
        </div>
      </div>

      {/* FORM */}
      <div className="space-y-4">
        {/* SMART SMS / RECEIPT OCR AUTO-FILL */}
        <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/50 p-3 dark:border-indigo-900/40 dark:bg-indigo-950/20">
          <input
            ref={ocrInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleOcrFileSelect}
            className="hidden"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              <Wand2 size={14} />
              Smart Auto-Fill (OCR / SMS)
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={scanningOcr || processingReceipt}
                onClick={() => ocrInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60 dark:bg-indigo-600 dark:hover:bg-indigo-500"
              >
                {scanningOcr ? (
                  <>
                    <Loader2 size={12} className="animate-spin" />
                    Scanning {ocrProgress}%
                  </>
                ) : (
                  <>
                    <Camera size={12} />
                    Scan Bill (OCR)
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowSmsParser((prev) => !prev)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {showSmsParser ? "Hide SMS" : "Paste SMS"}
              </button>
            </div>
          </div>

          {scanningOcr && (
            <div className="mt-2.5 space-y-1">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-emerald-200/70 dark:bg-emerald-950">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all duration-200"
                  style={{ width: `${Math.max(ocrProgress, 8)}%` }}
                />
              </div>
              <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                Reading receipt text locally in browser... {ocrProgress}%
              </p>
            </div>
          )}

          {ocrPreviewText && !scanningOcr && (
            <details className="mt-2 rounded-xl border border-emerald-200/60 bg-white/70 px-3 py-1.5 text-[11px] text-slate-600 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300">
              <summary className="cursor-pointer font-semibold text-emerald-700 dark:text-emerald-300">
                View scanned OCR text
              </summary>
              <pre className="mt-1.5 max-h-28 overflow-y-auto whitespace-pre-wrap font-mono text-[10px] leading-relaxed">
                {ocrPreviewText}
              </pre>
            </details>
          )}

          {showSmsParser && (
            <div className="mt-3 space-y-2.5">
              <textarea
                rows={3}
                value={smsText}
                onChange={(e) => setSmsText(e.target.value)}
                placeholder="e.g. Rs. 450.00 debited via UPI to Swiggy on 30-11-2026 Ref 123456"
                className={`w-full rounded-xl p-3 text-xs ${controlClass}`}
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSmsText("")}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={handleParseSms}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                >
                  <Wand2 size={13} />
                  Parse & Auto-Fill
                </button>
              </div>
            </div>
          )}
        </div>

        {/* NOTE */}
        <div>
          <label className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-300">
            Expense Note <span className="font-normal text-slate-400">(optional)</span>
          </label>

          <input
            type="text"
            placeholder="Dinner, Shopping, Fuel, Chai..."
            value={title}
            onChange={(event) => {
              const val = event.target.value;
              setTitle(val);
              if (!manualCategory && categories.length > 0) {
                const guessed = guessCategoryFromNote(val, categories);
                if (guessed) setCategoryId(String(guessed.id));
              }
            }}
            className={`h-11 w-full rounded-xl px-3.5 ${controlClass}`}
          />
        </div>

        {/* AMOUNT + DATE */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-300">
              Amount *
            </label>

            <input
              type="number"
              min="1"
              step="any"
              placeholder="₹ Enter amount"
              value={amount}
              onChange={(event) =>
                setAmount(event.target.value)
              }
              className={`h-11 w-full rounded-xl px-3.5 ${controlClass} tabular-nums font-bold`}
              required
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-300">
              Date
            </label>

            <input
              type="date"
              value={date}
              onChange={(event) =>
                setDate(event.target.value)
              }
              className={`h-11 w-full min-w-0 appearance-none rounded-xl px-3.5 ${controlClass}`}
            />
          </div>
        </div>

        {/* CATEGORY & PAYMENT ACCOUNT */}
        <div className={accounts.length > 0 ? "grid gap-4 sm:grid-cols-2" : ""}>
          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-300">
              Category <span className="font-normal text-slate-400">(auto)</span>
            </label>

            <select
              value={categoryId}
              onChange={(event) => {
                setCategoryId(event.target.value);
                setManualCategory(Boolean(event.target.value));
              }}
              className={`h-11 w-full min-w-0 appearance-none rounded-xl px-3.5 ${controlClass}`}
            >
              <option value="">
                Auto / Uncategorized
              </option>

              {categories.map((cat) => (
                <option
                  key={cat.id}
                  value={cat.id}
                >
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {accounts.length > 0 && (
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Payment Account
              </label>

              <select
                value={effectiveAccountId}
                onChange={(event) => setAccountId(event.target.value)}
                className={`h-12 w-full min-w-0 appearance-none rounded-2xl px-4 ${controlClass}`}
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

        {/* RECEIPT ATTACHMENT (OPTIONAL) */}
        <div>
          <label className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-300">
            Bill / Receipt (Optional)
          </label>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={handleReceiptSelect}
            className="hidden"
          />

          {receipt ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 dark:border-indigo-900/40 dark:bg-indigo-950/20">
              <div className="flex min-w-0 items-center gap-3">
                {receipt.mimeType === "application/pdf" ? (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
                    <FileText size={20} />
                  </div>
                ) : (
                  <img
                    src={receipt.dataUrl}
                    alt={receipt.fileName}
                    className="h-11 w-11 shrink-0 rounded-xl border border-slate-200 object-cover dark:border-slate-700"
                  />
                )}
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {receipt.fileName}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {receipt.mimeType === "application/pdf" ? "PDF" : "Compressed Image"} •{" "}
                    {formatFileSize(receipt.fileSize)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {receipt.mimeType !== "application/pdf" && (
                  <button
                    type="button"
                    disabled={scanningOcr}
                    onClick={() => runOcrOnReceiptData(receipt)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-indigo-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50 disabled:opacity-60 dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-300"
                  >
                    <ScanLine size={13} />
                    {scanningOcr ? `${ocrProgress}%` : "Scan OCR"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setReceipt(null);
                    setOcrPreviewText("");
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:border-rose-900/40 dark:bg-slate-900 dark:text-rose-400"
                >
                  <Trash2 size={13} />
                  Remove
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={processingReceipt}
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-3 text-xs font-semibold text-slate-600 transition hover:border-indigo-400 hover:bg-indigo-50/40 hover:text-indigo-700 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-300 dark:hover:border-indigo-500 dark:hover:text-indigo-300"
            >
              <Paperclip size={15} />
              {processingReceipt
                ? "Compressing receipt..."
                : "Attach Receipt (JPG, PNG, WEBP or PDF <= 1.5MB)"}
            </button>
          )}
        </div>

        {/* BUTTON */}
        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-indigo-600 dark:hover:bg-indigo-500"
        >
          <Plus size={17} />

          {loading
            ? "Adding Expense..."
            : "Add Expense"}
        </button>
      </div>
    </form>
  );
}