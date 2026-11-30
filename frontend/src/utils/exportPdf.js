import { formatCurrency, formatDate } from "./format";

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Generates a clean, printable Expense Statement via a hidden iframe so users can
 * save as PDF without popup-blocker issues.
 */
export function printExpenseStatementPdf({
  expenses = [],
  totalAmount = 0,
  filterSummary = "All Recorded Expenses",
}) {
  const categoryTotals = expenses.reduce((acc, item) => {
    const name = item.category_name || item.category || "Uncategorized";
    acc[name] = (acc[name] || 0) + Number(item.amount || 0);
    return acc;
  }, {});

  const sortedCategories = Object.entries(categoryTotals).sort(
    (a, b) => b[1] - a[1]
  );

  const generatedAt = new Date().toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const rowsHtml = expenses
    .map(
      (item, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>${escapeHtml(formatDate(item.expense_date))}</td>
        <td>${escapeHtml(item.note || item.description || "No note")}</td>
        <td><span class="badge">${escapeHtml(
          item.category_name || item.category || "Uncategorized"
        )}</span></td>
        <td>${escapeHtml(item.account_name || "-")}</td>
        <td class="amount">${escapeHtml(formatCurrency(item.amount))}</td>
      </tr>`
    )
    .join("");

  const categorySummaryHtml = sortedCategories
    .map(
      ([cat, amt]) => `
      <div class="cat-chip">
        <span>${escapeHtml(cat)}</span>
        <strong>${escapeHtml(formatCurrency(amt))}</strong>
      </div>`
    )
    .join("");

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Expense Statement</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 28px;
      background: #ffffff;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #10b981;
      padding-bottom: 16px;
      margin-bottom: 20px;
    }
    .brand { font-size: 22px; font-weight: 800; color: #065f46; margin: 0; }
    .sub { font-size: 12px; color: #64748b; margin-top: 4px; }
    .meta { text-align: right; font-size: 12px; color: #475569; }
    .cards {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      margin-bottom: 18px;
    }
    .card {
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 12px 14px;
      background: #f8fafc;
    }
    .card-label { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; }
    .card-val { font-size: 18px; font-weight: 800; color: #0f172a; margin-top: 4px; }
    .cats { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 20px; }
    .cat-chip {
      border: 1px solid #d1fae5;
      background: #ecfdf5;
      border-radius: 8px;
      padding: 6px 10px;
      font-size: 12px;
      display: flex;
      gap: 8px;
      align-items: center;
    }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th {
      background: #f1f5f9;
      color: #334155;
      text-align: left;
      padding: 10px;
      font-weight: 700;
      border-bottom: 1px solid #cbd5e1;
    }
    td { padding: 9px 10px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    .amount, th.amount { text-align: right; font-weight: 700; white-space: nowrap; }
    .badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 999px;
      background: #ecfdf5;
      color: #047857;
      font-weight: 600;
      font-size: 11px;
    }
    @media print {
      body { padding: 12px; }
      @page { margin: 12mm; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1 class="brand">Expense Tracker Statement</h1>
      <div class="sub">Filter: ${escapeHtml(filterSummary)}</div>
    </div>
    <div class="meta">
      <div>Generated: ${escapeHtml(generatedAt)}</div>
      <div>Smart Finance System</div>
    </div>
  </div>

  <div class="cards">
    <div class="card">
      <div class="card-label">Transactions</div>
      <div class="card-val">${expenses.length}</div>
    </div>
    <div class="card">
      <div class="card-label">Total Spent</div>
      <div class="card-val">${escapeHtml(formatCurrency(totalAmount))}</div>
    </div>
    <div class="card">
      <div class="card-label">Categories</div>
      <div class="card-val">${sortedCategories.length}</div>
    </div>
  </div>

  ${
    sortedCategories.length
      ? `<div class="cats">${categorySummaryHtml}</div>`
      : ""
  }

  <table>
    <thead>
      <tr>
        <th style="width: 44px;">#</th>
        <th style="width: 110px;">Date</th>
        <th>Description / Note</th>
        <th style="width: 120px;">Category</th>
        <th style="width: 120px;">Account</th>
        <th class="amount" style="width: 110px;">Amount</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>
</body>
</html>`;

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    iframe.remove();
    throw new Error("Unable to initialize print frame");
  }

  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => iframe.remove(), 1500);
  }, 250);
}
