import { useEffect, useRef, useState } from "react";
import {
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  Loader2,
  Paperclip,
  RefreshCw,
  ScanLine,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import toast from "react-hot-toast";

import {
  deleteExpenseReceipt,
  getExpenseReceipt,
  uploadExpenseReceipt,
} from "../api/expenses";
import { secondaryButtonClass } from "./ui/Primitives";
import { formatCurrency, formatDate } from "../utils/format";
import {
  compressAndReadReceiptFile,
  formatFileSize,
  parseUpiOrBillText,
  scanReceiptImageWithOcr,
} from "../utils/receiptHelper";

export default function ReceiptModal({
  expense,
  onClose,
  onUpdated,
}) {
  const fileInputRef = useRef(null);
  const [loading, setLoading] = useState(Boolean(expense?.receipt_id));
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [scanningOcr, setScanningOcr] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrResult, setOcrResult] = useState(null);

  useEffect(() => {
    let active = true;
    const loadReceipt = async () => {
      if (!expense?.id || !expense?.receipt_id) {
        setReceipt(null);
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const res = await getExpenseReceipt(expense.id);
        if (active) {
          setReceipt(res?.data?.data || null);
        }
      } catch (err) {
        if (active) {
          setReceipt(null);
          toast.error(
            err?.response?.data?.message || "Could not load receipt"
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadReceipt();
    return () => {
      active = false;
    };
  }, [expense?.id, expense?.receipt_id]);

  if (!expense) return null;

  const handleFileSelected = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    try {
      setSaving(true);
      const prepared = await compressAndReadReceiptFile(file);
      const res = await uploadExpenseReceipt(expense.id, prepared);
      setReceipt(res?.data?.data || prepared);
      toast.success(
        receipt ? "Receipt replaced successfully" : "Receipt attached successfully"
      );
      await onUpdated?.();
    } catch (err) {
      toast.error(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to upload receipt"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Remove this receipt attachment?")) return;

    try {
      setDeleting(true);
      await deleteExpenseReceipt(expense.id);
      setReceipt(null);
      toast.success("Receipt deleted");
      await onUpdated?.();
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "Failed to delete receipt"
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleDownload = () => {
    if (!receipt?.data_url) return;
    const link = document.createElement("a");
    link.href = receipt.data_url;
    link.download = receipt.file_name || `receipt-${expense.id}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleScanExistingReceipt = async () => {
    if (!receipt?.data_url || receipt?.mime_type === "application/pdf") return;
    try {
      setScanningOcr(true);
      setOcrProgress(0);
      const { text, confidence } = await scanReceiptImageWithOcr(receipt.data_url, {
        onProgress: (p) => setOcrProgress(p),
      });
      const parsed = parseUpiOrBillText(text);
      setOcrResult({ text, confidence, parsed });
      toast.success("Receipt scanned with OCR");
    } catch (err) {
      toast.error(err?.message || "Failed to scan receipt");
    } finally {
      setScanningOcr(false);
      setOcrProgress(0);
    }
  };

  const handleCopyOcrText = async () => {
    if (!ocrResult?.text) return;
    await navigator.clipboard.writeText(ocrResult.text);
    toast.success("Scanned receipt text copied");
  };

  const isPdf = receipt?.mime_type === "application/pdf";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* HEADER */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-violet-600 dark:text-violet-400">
              <Paperclip size={13} />
              Bill / Receipt Attachment
            </div>
            <h3 className="mt-1 truncate text-lg font-bold text-slate-900 dark:text-white">
              {expense.note || expense.category_name || "Expense Receipt"}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {formatCurrency(expense.amount)} •{" "}
              {formatDate(expense.expense_date)}
              {receipt?.file_size
                ? ` • ${formatFileSize(receipt.file_size)}`
                : ""}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* BODY */}
        <div className="flex-1 overflow-y-auto p-6">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={handleFileSelected}
            className="hidden"
          />

          {loading ? (
            <div className="flex h-64 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/40">
              <RefreshCw
                size={24}
                className="animate-spin text-violet-500"
              />
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Loading receipt preview...
              </p>
            </div>
          ) : receipt?.data_url ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
                <div className="flex min-w-0 items-center gap-2">
                  {isPdf ? (
                    <FileText size={15} className="shrink-0 text-rose-500" />
                  ) : (
                    <ImageIcon size={15} className="shrink-0 text-emerald-500" />
                  )}
                  <span className="truncate font-medium">
                    {receipt.file_name}
                  </span>
                </div>
                <span className="shrink-0 text-slate-400">
                  {isPdf ? "PDF" : "Image"}
                </span>
              </div>

              {isPdf ? (
                /^data:application\/pdf;base64,[A-Za-z0-9+/=]+$/i.test(receipt.data_url) ? (
                  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950">
                    <iframe
                      src={receipt.data_url}
                      title={receipt.file_name || "PDF Receipt"}
                      className="h-[52vh] w-full"
                    />
                  </div>
                ) : (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300">
                    Blocked invalid or unsafe PDF receipt payload.
                  </div>
                )
              ) : /^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(receipt.data_url) ? (
                <div className="flex items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-950">
                  <img
                    src={receipt.data_url}
                    alt={receipt.file_name || "Expense receipt"}
                    className="max-h-[55vh] w-auto rounded-xl object-contain"
                  />
                </div>
              ) : (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300">
                  Blocked invalid or unsafe image receipt payload.
                </div>
              )}

              {ocrResult && (
                <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-4 text-xs dark:border-emerald-900/40 dark:bg-emerald-950/20">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-bold text-emerald-800 dark:text-emerald-300">
                      OCR Extracted Details ({ocrResult.confidence}% confidence)
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyOcrText}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300"
                    >
                      <Copy size={12} />
                      Copy Text
                    </button>
                  </div>
                  {ocrResult.parsed?.matchedFields > 0 && (
                    <div className="mb-2 flex flex-wrap gap-2 text-[11px] font-semibold">
                      {ocrResult.parsed.amount && (
                        <span className="rounded-lg bg-white px-2 py-0.5 text-slate-700 dark:bg-slate-900 dark:text-slate-200">
                          Detected Amount: {formatCurrency(ocrResult.parsed.amount)}
                        </span>
                      )}
                      {ocrResult.parsed.expenseDate && (
                        <span className="rounded-lg bg-white px-2 py-0.5 text-slate-700 dark:bg-slate-900 dark:text-slate-200">
                          Date: {ocrResult.parsed.expenseDate}
                        </span>
                      )}
                      {ocrResult.parsed.note && (
                        <span className="rounded-lg bg-white px-2 py-0.5 text-slate-700 dark:bg-slate-900 dark:text-slate-200">
                          Merchant: {ocrResult.parsed.note}
                        </span>
                      )}
                    </div>
                  )}
                  <pre className="max-h-32 overflow-y-auto whitespace-pre-wrap rounded-xl bg-white/80 p-2.5 font-mono text-[11px] text-slate-700 dark:bg-slate-900/80 dark:text-slate-300">
                    {ocrResult.text || "No readable text found."}
                  </pre>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-950/40">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/10 text-violet-600 dark:text-violet-400">
                <Upload size={22} />
              </div>
              <h4 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
                No receipt attached yet
              </h4>
              <p className="mt-1 max-w-sm text-xs leading-5 text-slate-500 dark:text-slate-400">
                Upload a photo (JPG, PNG, WEBP) or PDF invoice/bill (up to 1.5 MB).
                Images are automatically compressed before saving.
              </p>
              <button
                type="button"
                disabled={saving}
                onClick={() => fileInputRef.current?.click()}
                className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl bg-violet-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-violet-500 disabled:opacity-60"
              >
                <Upload size={16} />
                {saving ? "Uploading..." : "Choose File to Attach"}
              </button>
            </div>
          )}
        </div>

        {/* FOOTER ACTIONS */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/80 px-6 py-4 dark:border-slate-800 dark:bg-slate-950/50">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving || deleting}
              onClick={() => fileInputRef.current?.click()}
              className={secondaryButtonClass}
            >
              <Upload size={15} />
              {saving
                ? "Uploading..."
                : receipt
                ? "Replace Receipt"
                : "Upload Receipt"}
            </button>

            {receipt?.data_url && (
              <>
                {!isPdf && (
                  <button
                    type="button"
                    disabled={scanningOcr}
                    onClick={handleScanExistingReceipt}
                    className={secondaryButtonClass}
                  >
                    {scanningOcr ? (
                      <>
                        <Loader2 size={15} className="animate-spin" />
                        Scanning {ocrProgress}%
                      </>
                    ) : (
                      <>
                        <ScanLine size={15} />
                        Extract Text (OCR)
                      </>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDownload}
                  className={secondaryButtonClass}
                >
                  <Download size={15} />
                  Download
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            {receipt && (
              <button
                type="button"
                disabled={deleting || saving}
                onClick={handleDelete}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 text-sm font-medium text-rose-600 transition hover:bg-rose-100 disabled:opacity-60 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-400 dark:hover:bg-rose-950/50"
              >
                <Trash2 size={15} />
                {deleting ? "Removing..." : "Delete"}
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
