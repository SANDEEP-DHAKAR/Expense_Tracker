import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from "lucide-react";
import toast from "react-hot-toast";

import { checkImportExpenses, importExpenses } from "../api/expenses";
import { controlClass, secondaryButtonClass } from "./ui/Primitives";
import {
  SAMPLE_IMPORT_CSV,
  autoGuessColumnMapping,
  matchCategoryForRow,
  parseCsvText,
  parseFlexibleAmount,
  parseFlexibleDate,
} from "../utils/csvImport";
import { formatCurrency } from "../utils/format";

export default function ImportExpensesModal({
  isOpen,
  onClose,
  categories = [],
  accounts = [],
  onImported,
}) {
  const [step, setStep] = useState(1);
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState([]);
  const [rawRows, setRawRows] = useState([]);
  const [dateFormatMode, setDateFormatMode] = useState("dmy");

  const [mapping, setMapping] = useState({
    dateIndex: -1,
    noteIndex: -1,
    amountIndex: -1,
    creditIndex: -1,
    categoryIndex: -1,
  });

  const [targetAccountId, setTargetAccountId] = useState(() => {
    const def = accounts.find((a) => a.is_default) || accounts[0];
    return def ? String(def.id) : "";
  });
  const [fallbackCategoryId, setFallbackCategoryId] = useState("");

  useEffect(() => {
    if (!targetAccountId && accounts.length > 0) {
      const def = accounts.find((a) => a.is_default) || accounts[0];
      if (def) setTargetAccountId(String(def.id));
    }
  }, [accounts, targetAccountId]);

  const [previewRows, setPreviewRows] = useState([]);
  const [checkingDuplicates, setCheckingDuplicates] = useState(false);
  const [importing, setImporting] = useState(false);

  const resetAll = () => {
    setStep(1);
    setFileName("");
    setHeaders([]);
    setRawRows([]);
    setPreviewRows([]);
  };

  const handleClose = () => {
    resetAll();
    onClose?.();
  };

  const processCsvContent = (text, name) => {
    const parsed = parseCsvText(text);
    if (parsed.headers.length === 0 || parsed.rows.length === 0) {
      toast.error("CSV file appears empty or invalid");
      return;
    }
    if (parsed.rows.length > 1000) {
      toast("Loaded first 1,000 rows from file");
    }

    setFileName(name);
    setHeaders(parsed.headers);
    setRawRows(parsed.rows.slice(0, 1000));
    setMapping(autoGuessColumnMapping(parsed.headers));
    setStep(2);
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv") && file.type !== "text/csv") {
      toast.error("Please upload a .csv file");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      processCsvContent(e.target?.result || "", file.name);
    };
    reader.readAsText(file);
  };

  const handleDownloadSample = () => {
    const blob = new Blob([SAMPLE_IMPORT_CSV], {
      type: "text/csv;charset=utf-8;",
    });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "sample-bank-statement.csv");
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  };

  const handleBuildPreview = async () => {
    if (mapping.dateIndex < 0 || mapping.amountIndex < 0) {
      toast.error("Please map both Date and Debit/Amount columns");
      return;
    }

    const built = rawRows.map((cols, idx) => {
      const rawDate = cols[mapping.dateIndex] || "";
      const rawAmount = cols[mapping.amountIndex] || "";
      const rawCredit =
        mapping.creditIndex >= 0 ? cols[mapping.creditIndex] || "" : "";
      const rawNote =
        mapping.noteIndex >= 0 ? cols[mapping.noteIndex] || "" : "";
      const rawCategory =
        mapping.categoryIndex >= 0 ? cols[mapping.categoryIndex] || "" : "";

      const expenseDate = parseFlexibleDate(rawDate, dateFormatMode);
      const amount = parseFlexibleAmount(rawAmount);
      const creditAmount = parseFlexibleAmount(rawCredit);
      const note = String(rawNote || "").trim().slice(0, 255);

      let skipReason = null;
      if (!amount && creditAmount) {
        skipReason = "Credit / Income row";
      } else if (!expenseDate) {
        skipReason = "Invalid date";
      } else if (!amount) {
        skipReason = "Invalid or zero amount";
      }

      const categoryId = matchCategoryForRow({
        note,
        csvCategory: rawCategory,
        categories,
        fallbackCategoryId,
      });

      return {
        rowNumber: idx + 2,
        expenseDate,
        amount,
        note: note || "Imported expense",
        categoryId,
        skipReason,
        isDuplicate: false,
        duplicateReason: null,
        selected: !skipReason,
      };
    });

    const validRows = built
      .map((r, i) => ({ ...r, origIndex: i }))
      .filter((r) => !r.skipReason);

    if (validRows.length === 0) {
      toast.error("No valid expense rows found with current column mapping");
      return;
    }

    try {
      setCheckingDuplicates(true);
      const res = await checkImportExpenses(
        validRows.map((r) => ({
          amount: r.amount,
          expenseDate: r.expenseDate,
          note: r.note,
        }))
      );

      const dupResults = res?.data?.data?.results || [];
      dupResults.forEach((dup, idx) => {
        const targetIndex = validRows[idx]?.origIndex;
        if (targetIndex !== undefined && dup.isDuplicate) {
          built[targetIndex].isDuplicate = true;
          built[targetIndex].duplicateReason = dup.reason;
          built[targetIndex].selected = false;
        }
      });

      setPreviewRows(built);
      setStep(3);
    } catch (err) {
      console.error("DUPLICATE CHECK ERROR:", err);
      toast.error(
        err?.response?.data?.message || "Failed to validate CSV rows"
      );
    } finally {
      setCheckingDuplicates(false);
    }
  };

  const selectedRows = useMemo(
    () => previewRows.filter((r) => r.selected && !r.skipReason),
    [previewRows]
  );

  const stats = useMemo(() => {
    const valid = previewRows.filter((r) => !r.skipReason).length;
    const duplicates = previewRows.filter((r) => r.isDuplicate).length;
    const invalid = previewRows.filter((r) => Boolean(r.skipReason)).length;
    const selectedTotal = selectedRows.reduce(
      (sum, r) => sum + Number(r.amount || 0),
      0
    );
    return { valid, duplicates, invalid, selectedTotal };
  }, [previewRows, selectedRows]);

  const toggleRowSelection = (index) => {
    setPreviewRows((prev) =>
      prev.map((r, i) =>
        i === index && !r.skipReason ? { ...r, selected: !r.selected } : r
      )
    );
  };

  const updateRowCategory = (index, categoryId) => {
    setPreviewRows((prev) =>
      prev.map((r, i) => (i === index ? { ...r, categoryId } : r))
    );
  };

  const selectAllNonDuplicates = () => {
    setPreviewRows((prev) =>
      prev.map((r) => ({
        ...r,
        selected: !r.skipReason && !r.isDuplicate,
      }))
    );
  };

  const handleConfirmImport = async () => {
    if (selectedRows.length === 0) {
      toast.error("Select at least one row to import");
      return;
    }

    try {
      setImporting(true);
      const res = await importExpenses({
        accountId: targetAccountId ? Number(targetAccountId) : null,
        rows: selectedRows.map((r) => ({
          amount: r.amount,
          expenseDate: r.expenseDate,
          note: r.note,
          categoryId: r.categoryId ? Number(r.categoryId) : null,
        })),
      });

      toast.success(
        res?.data?.message || `${selectedRows.length} expenses imported!`
      );
      await onImported?.();
      handleClose();
    } catch (err) {
      console.error("IMPORT EXPENSES ERROR:", err);
      toast.error(err?.response?.data?.message || "Import failed");
    } finally {
      setImporting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-[28px] border border-emerald-200/50 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* HEADER */}
        <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-green-600 text-white shadow-md">
              <FileSpreadsheet size={18} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Bulk CSV / Bank Statement Importer
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Step {step} of 3 •{" "}
                {step === 1
                  ? "Upload CSV file"
                  : step === 2
                    ? "Map columns & wallet"
                    : "Review duplicates & categories"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <X size={18} />
          </button>
        </div>

        {/* BODY */}
        <div className="flex-1 overflow-y-auto p-6">
          {step === 1 && (
            <div className="space-y-5">
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-emerald-300/80 bg-emerald-50/30 px-6 py-14 text-center transition hover:bg-emerald-50/60 dark:border-emerald-900/50 dark:bg-emerald-950/15">
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-green-600 text-white shadow-lg">
                  <Upload size={24} />
                </div>
                <p className="text-base font-bold text-slate-900 dark:text-white">
                  Click to choose a Bank / UPI CSV file
                </p>
                <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
                  Supports comma, semicolon, or tab-separated CSVs up to 1,000 rows. Credit-only rows in bank statements are automatically skipped.
                </p>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/50">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Statement Date Format:
                  </span>
                  <select
                    value={dateFormatMode}
                    onChange={(e) => setDateFormatMode(e.target.value)}
                    className={`h-9 rounded-xl text-xs ${controlClass}`}
                  >
                    <option value="dmy">DD/MM/YYYY (India / Bank)</option>
                    <option value="mdy">MM/DD/YYYY (US)</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleDownloadSample}
                  className={secondaryButtonClass}
                >
                  <Download size={14} />
                  <span>Download Sample CSV</span>
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/50 px-4 py-3 text-xs font-semibold text-emerald-800 dark:border-emerald-900/40 dark:bg-emerald-950/20 dark:text-emerald-300">
                Loaded <strong>{fileName}</strong> • {rawRows.length} data row(s) detected
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                    Date Column *
                  </label>
                  <select
                    value={mapping.dateIndex}
                    onChange={(e) =>
                      setMapping((m) => ({ ...m, dateIndex: Number(e.target.value) }))
                    }
                    className={`${controlClass} w-full`}
                  >
                    <option value={-1}>Select column...</option>
                    {headers.map((h, i) => (
                      <option key={h + i} value={i}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                    Debit / Amount Column *
                  </label>
                  <select
                    value={mapping.amountIndex}
                    onChange={(e) =>
                      setMapping((m) => ({
                        ...m,
                        amountIndex: Number(e.target.value),
                      }))
                    }
                    className={`${controlClass} w-full`}
                  >
                    <option value={-1}>Select column...</option>
                    {headers.map((h, i) => (
                      <option key={h + i} value={i}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                    Description / Narration
                  </label>
                  <select
                    value={mapping.noteIndex}
                    onChange={(e) =>
                      setMapping((m) => ({ ...m, noteIndex: Number(e.target.value) }))
                    }
                    className={`${controlClass} w-full`}
                  >
                    <option value={-1}>None</option>
                    {headers.map((h, i) => (
                      <option key={h + i} value={i}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                    Credit Column (Auto-skip if credit)
                  </label>
                  <select
                    value={mapping.creditIndex}
                    onChange={(e) =>
                      setMapping((m) => ({
                        ...m,
                        creditIndex: Number(e.target.value),
                      }))
                    }
                    className={`${controlClass} w-full`}
                  >
                    <option value={-1}>None</option>
                    {headers.map((h, i) => (
                      <option key={h + i} value={i}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                    CSV Category Column (Optional)
                  </label>
                  <select
                    value={mapping.categoryIndex}
                    onChange={(e) =>
                      setMapping((m) => ({
                        ...m,
                        categoryIndex: Number(e.target.value),
                      }))
                    }
                    className={`${controlClass} w-full`}
                  >
                    <option value={-1}>Auto-detect from narration</option>
                    {headers.map((h, i) => (
                      <option key={h + i} value={i}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                    Fallback Category
                  </label>
                  <select
                    value={fallbackCategoryId}
                    onChange={(e) => setFallbackCategoryId(e.target.value)}
                    className={`${controlClass} w-full`}
                  >
                    <option value="">Uncategorized</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={String(cat.id)}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {accounts.length > 0 && (
                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
                  <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Import All Selected Transactions Into Payment Account / Wallet
                  </label>
                  <select
                    value={targetAccountId}
                    onChange={(e) => setTargetAccountId(e.target.value)}
                    className={`${controlClass} w-full sm:w-80`}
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

              {/* RAW SAMPLE PREVIEW */}
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  First 3 Raw Rows Preview
                </p>
                <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 dark:bg-slate-800">
                      <tr>
                        {headers.map((h, i) => (
                          <th key={h + i} className="px-3 py-2 font-bold">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {rawRows.slice(0, 3).map((row, idx) => (
                        <tr key={idx}>
                          {headers.map((_, cIdx) => (
                            <td key={cIdx} className="px-3 py-2 text-slate-600 dark:text-slate-300">
                              {row[cIdx] || "-"}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              {/* STATS SUMMARY */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                    {selectedRows.length} Selected ({formatCurrency(stats.selectedTotal)})
                  </span>
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                    {stats.duplicates} Possible Duplicates
                  </span>
                  {stats.invalid > 0 && (
                    <span className="rounded-full bg-slate-200 px-3 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {stats.invalid} Skipped (Credit / Invalid)
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={selectAllNonDuplicates}
                  className="text-xs font-bold text-emerald-600 underline hover:text-emerald-700 dark:text-emerald-400"
                >
                  Select All Clean Rows
                </button>
              </div>

              {/* PREVIEW TABLE */}
              <div className="max-h-[45vh] overflow-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800">
                    <tr>
                      <th className="px-3 py-2.5">Import</th>
                      <th className="px-3 py-2.5">Date</th>
                      <th className="px-3 py-2.5">Description</th>
                      <th className="px-3 py-2.5">Category</th>
                      <th className="px-3 py-2.5 text-right">Amount</th>
                      <th className="px-3 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {previewRows.map((row, idx) => (
                      <tr
                        key={row.rowNumber}
                        className={
                          row.skipReason
                            ? "bg-slate-50/70 opacity-60 dark:bg-slate-950/40"
                            : row.isDuplicate
                              ? "bg-amber-50/40 dark:bg-amber-950/15"
                              : ""
                        }
                      >
                        <td className="px-3 py-2">
                          <input
                            type="checkbox"
                            disabled={Boolean(row.skipReason)}
                            checked={row.selected}
                            onChange={() => toggleRowSelection(idx)}
                            className="h-4 w-4 accent-emerald-600"
                          />
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap font-medium">
                          {row.expenseDate || "-"}
                        </td>
                        <td className="max-w-[220px] truncate px-3 py-2 font-semibold">
                          {row.note}
                        </td>
                        <td className="px-3 py-2">
                          {row.skipReason ? (
                            "-"
                          ) : (
                            <select
                              value={row.categoryId}
                              onChange={(e) =>
                                updateRowCategory(idx, e.target.value)
                              }
                              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                            >
                              <option value="">Uncategorized</option>
                              {categories.map((cat) => (
                                <option key={cat.id} value={String(cat.id)}>
                                  {cat.name}
                                </option>
                              ))}
                            </select>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right font-bold whitespace-nowrap">
                          {row.amount ? formatCurrency(row.amount) : "-"}
                        </td>
                        <td className="px-3 py-2">
                          {row.skipReason ? (
                            <span className="text-[11px] font-semibold text-slate-500">
                              {row.skipReason}
                            </span>
                          ) : row.isDuplicate ? (
                            <span
                              title={row.duplicateReason}
                              className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                            >
                              <AlertTriangle size={10} />
                              Duplicate
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                              <CheckCircle2 size={10} />
                              Ready
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* FOOTER */}
        <div className="flex items-center justify-between border-t border-slate-200/80 px-6 py-4 dark:border-slate-800">
          <div>
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                className={secondaryButtonClass}
              >
                <ArrowLeft size={14} />
                <span>Back</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClose}
              className={secondaryButtonClass}
            >
              Cancel
            </button>

            {step === 2 && (
              <button
                type="button"
                disabled={checkingDuplicates}
                onClick={handleBuildPreview}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 px-4 text-xs font-bold text-white shadow-md hover:opacity-95 disabled:opacity-60"
              >
                <span>
                  {checkingDuplicates ? "Checking Duplicates..." : "Preview & Match"}
                </span>
                <ArrowRight size={14} />
              </button>
            )}

            {step === 3 && (
              <button
                type="button"
                disabled={importing || selectedRows.length === 0}
                onClick={handleConfirmImport}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 px-5 text-xs font-bold text-white shadow-md hover:opacity-95 disabled:opacity-50"
              >
                <CheckCircle2 size={14} />
                <span>
                  {importing
                    ? "Importing..."
                    : `Import ${selectedRows.length} Expense(s)`}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
