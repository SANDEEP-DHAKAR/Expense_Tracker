const CURRENCY_PDF_PREFIX = {
  INR: "Rs. ",
  USD: "$",
  EUR: "EUR ",
  GBP: "GBP ",
};

const formatPdfMoney = (value, currency = "INR", locale = "en-IN") => {
  const num = Number(value || 0);
  const absFormatted = new Intl.NumberFormat(locale || "en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(num));
  const prefix = CURRENCY_PDF_PREFIX[currency] || `${currency} `;
  return `${num < 0 ? "-" : ""}${prefix}${absFormatted}`;
};

const formatMonthTitle = (monthStr) => {
  if (!monthStr || !/^\d{4}-\d{2}$/.test(monthStr)) return monthStr || "Monthly Statement";
  const [y, m] = monthStr.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
};

const formatShortDate = (dateStr) => {
  if (!dateStr) return "-";
  const d = new Date(`${String(dateStr).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export async function generateMonthlyPdfStatement(statement) {
  if (!statement) {
    throw new Error("Statement data is unavailable");
  }

  const [{ jsPDF }, autoTableModule] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);

  const autoTable = autoTableModule.default || autoTableModule;

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  const currency = statement.preferences?.currency || "INR";
  const locale = statement.preferences?.locale || "en-IN";
  const money = (v) => formatPdfMoney(v, currency, locale);
  const monthTitle = formatMonthTitle(statement.month);
  const summary = statement.summary || {};

  // 1. HEADER BANNER
  doc.setFillColor(16, 185, 129); // emerald-500
  doc.rect(0, 0, pageWidth, 34, "F");
  doc.setFillColor(6, 95, 70); // emerald-800 accent strip
  doc.rect(0, 31, pageWidth, 3, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("EXPENSE TRACKER", margin, 14);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Monthly Financial Statement  |  ${monthTitle}`, margin, 22);

  doc.setFontSize(8.5);
  doc.text(
    `Generated: ${new Date(statement.generated_at || Date.now()).toLocaleString("en-IN")}`,
    pageWidth - margin,
    14,
    { align: "right" }
  );
  doc.text(`Currency: ${currency}`, pageWidth - margin, 22, { align: "right" });

  // 2. ACCOUNT HOLDER METADATA
  let y = 42;
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(`Account Holder: ${statement.user?.name || "User"}`, margin, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Email: ${statement.user?.email || "-"}`, margin, y + 5);
  doc.text(
    `Period: ${statement.month}-01 to ${statement.month}-${String(summary.total_days || 30).padStart(2, "0")}`,
    pageWidth - margin,
    y + 5,
    { align: "right" }
  );

  // 3. EXECUTIVE KPI SUMMARY CARDS
  y += 12;
  const cardGap = 4;
  const cardWidth = (pageWidth - margin * 2 - cardGap * 3) / 4;
  const kpis = [
    {
      label: "TOTAL INCOME",
      value: money(summary.total_income),
      sub: `${summary.income_count || 0} inflow(s)`,
      border: [16, 185, 129],
    },
    {
      label: "TOTAL EXPENSE",
      value: money(summary.total_expense),
      sub: `${summary.expense_count || 0} transaction(s)`,
      border: [244, 63, 94],
    },
    {
      label: "NET SAVINGS",
      value: money(summary.net_savings),
      sub:
        summary.savings_rate !== null && summary.savings_rate !== undefined
          ? `${summary.savings_rate}% savings rate`
          : "No income logged",
      border: [6, 182, 212],
    },
    {
      label: "MONTHLY BUDGET",
      value: summary.budget_limit > 0 ? money(summary.budget_limit) : "Not Set",
      sub:
        summary.budget_limit > 0
          ? `${summary.budget_used_pct}% used`
          : `Avg/day: ${money(summary.avg_daily_spend)}`,
      border: [245, 158, 11],
    },
  ];

  kpis.forEach((kpi, idx) => {
    const x = margin + idx * (cardWidth + cardGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, y, cardWidth, 21, 2, 2, "FD");
    doc.setFillColor(...kpi.border);
    doc.rect(x, y, cardWidth, 1.5, "F");

    doc.setTextColor(100, 116, 139);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.text(kpi.label, x + 3, y + 6.5);

    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.text(String(kpi.value).slice(0, 20), x + 3, y + 13);

    doc.setTextColor(100, 116, 139);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.text(kpi.sub, x + 3, y + 18);
  });

  y += 29;

  // 4. CATEGORY BREAKDOWN TABLE
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Category-Wise Spending Breakdown", margin, y);
  y += 3;

  const catRows = (statement.categories || []).map((c) => [
    c.category_name,
    String(c.tx_count),
    money(c.total_spent),
    `${c.share_pct}%`,
    c.budget_limit ? money(c.budget_limit) : "-",
    c.status,
  ]);

  autoTable(doc, {
    startY: y,
    head: [["Category", "Txns", "Total Spent", "Share", "Cat Budget", "Status"]],
    body:
      catRows.length > 0
        ? catRows
        : [["No category spending recorded for this month", "-", "-", "-", "-", "-"]],
    margin: { left: margin, right: margin },
    theme: "grid",
    headStyles: { fillColor: [16, 185, 129], textColor: 255, fontSize: 8.5, fontStyle: "bold" },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      1: { halign: "center", cellWidth: 16 },
      2: { halign: "right" },
      3: { halign: "right", cellWidth: 18 },
      4: { halign: "right" },
      5: { halign: "center", cellWidth: 24 },
    },
  });

  y = doc.lastAutoTable.finalY + 9;

  // 5. WALLETS & PAYMENT ACCOUNTS SNAPSHOT
  if ((statement.accounts || []).length > 0) {
    if (y > pageHeight - 45) {
      doc.addPage();
      y = 18;
    }

    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("Wallets & Payment Accounts Snapshot", margin, y);
    y += 3;

    autoTable(doc, {
      startY: y,
      head: [["Wallet / Account", "Type", "Current Balance", "This Month Inflow", "This Month Spend"]],
      body: statement.accounts.map((a) => [
        a.name,
        String(a.type || "bank").toUpperCase(),
        money(a.current_balance),
        money(a.monthly_income),
        money(a.monthly_spent),
      ]),
      margin: { left: margin, right: margin },
      theme: "grid",
      headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5, fontStyle: "bold" },
      bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        2: { halign: "right" },
        3: { halign: "right" },
        4: { halign: "right" },
      },
    });

    y = doc.lastAutoTable.finalY + 9;
  }

  // 6. INCOME LEDGER
  if ((statement.incomes || []).length > 0) {
    if (y > pageHeight - 45) {
      doc.addPage();
      y = 18;
    }

    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(`Income Inflows (${statement.incomes.length})`, margin, y);
    y += 3;

    autoTable(doc, {
      startY: y,
      head: [["Date", "Source", "Wallet", "Note", "Amount"]],
      body: statement.incomes.map((inc) => [
        formatShortDate(inc.income_date),
        inc.source,
        inc.account_name || "-",
        inc.note || "-",
        money(inc.amount),
      ]),
      margin: { left: margin, right: margin },
      theme: "striped",
      headStyles: { fillColor: [6, 182, 212], textColor: 255, fontSize: 8.5, fontStyle: "bold" },
      bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
      columnStyles: {
        0: { cellWidth: 26 },
        4: { halign: "right", fontStyle: "bold" },
      },
    });

    y = doc.lastAutoTable.finalY + 9;
  }

  // 7. DETAILED EXPENSE LEDGER
  if (y > pageHeight - 45) {
    doc.addPage();
    y = 18;
  }

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(`Detailed Expense Ledger (${(statement.expenses || []).length})`, margin, y);
  y += 3;

  const expRows = (statement.expenses || []).map((exp) => [
    formatShortDate(exp.expense_date),
    exp.note || "-",
    exp.category_name || "Uncategorized",
    exp.account_name || "-",
    money(exp.amount),
  ]);

  autoTable(doc, {
    startY: y,
    head: [["Date", "Description / Merchant", "Category", "Wallet", "Amount"]],
    body:
      expRows.length > 0
        ? expRows
        : [["-", "No expenses recorded for this month", "-", "-", money(0)]],
    margin: { left: margin, right: margin },
    theme: "striped",
    headStyles: { fillColor: [16, 185, 129], textColor: 255, fontSize: 8.5, fontStyle: "bold" },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    columnStyles: {
      0: { cellWidth: 26 },
      2: { cellWidth: 32 },
      3: { cellWidth: 30 },
      4: { halign: "right", fontStyle: "bold" },
    },
  });

  // 8. PAGE FOOTERS
  const totalPages = doc.internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Expense Tracker • Personal Finance Statement (${monthTitle})`,
      margin,
      pageHeight - 7
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 7, {
      align: "right",
    });
  }

  doc.save(`expense-tracker-statement-${statement.month}.pdf`);
}
