import { useState } from "react";
import { FileDown, Loader2 } from "lucide-react";
import toast from "react-hot-toast";

import { getMonthlyStatement } from "../api/insights";
import { generateMonthlyPdfStatement } from "../utils/pdfStatement";
import { secondaryButtonClass } from "./ui/Primitives";

export default function MonthlyPdfButton({
  month,
  label = "PDF Statement",
  className = "",
  compact = false,
}) {
  const [downloading, setDownloading] = useState(false);

  const targetMonth = month || new Date().toISOString().slice(0, 7);

  const handleDownload = async () => {
    try {
      setDownloading(true);
      const res = await getMonthlyStatement(targetMonth);
      const statement = res?.data?.data;
      if (!statement) {
        throw new Error("Could not fetch statement data");
      }
      await generateMonthlyPdfStatement(statement);
      toast.success(`Downloaded ${targetMonth} PDF statement!`);
    } catch (err) {
      console.error("PDF STATEMENT ERROR:", err);
      toast.error(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to generate PDF statement"
      );
    } finally {
      setDownloading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleDownload}
      disabled={downloading}
      className={
        className ||
        `${secondaryButtonClass} ${
          compact ? "h-10 px-3 text-xs" : ""
        } border-emerald-200/80 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900/40 dark:text-emerald-300 dark:hover:bg-slate-800`
      }
      title={`Download PDF Statement for ${targetMonth}`}
    >
      {downloading ? (
        <Loader2 size={15} className="shrink-0 animate-spin" />
      ) : (
        <FileDown size={15} className="shrink-0" />
      )}
      <span>{downloading ? "Generating..." : label}</span>
    </button>
  );
}
