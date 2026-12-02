const MONTH_NAME_MAP = {
  jan: "01",
  feb: "02",
  mar: "03",
  apr: "04",
  may: "05",
  jun: "06",
  jul: "07",
  aug: "08",
  sep: "09",
  oct: "10",
  nov: "11",
  dec: "12",
};

const KEYWORD_CATEGORY_HINTS = [
  {
    keywords: ["swiggy", "zomato", "food", "cafe", "coffee", "tea", "chai", "restaurant", "dinner", "lunch", "breakfast", "pizza", "burger", "domino", "kfc", "mcdonald"],
    categoryMatches: ["food", "dining", "restaurant"],
  },
  {
    keywords: ["blinkit", "zepto", "instamart", "bigbasket", "dmart", "grocery", "grocer", "milk", "vegetable", "supermarket"],
    categoryMatches: ["grocer", "food", "shopping", "household"],
  },
  {
    keywords: ["uber", "ola", "rapido", "metro", "irctc", "train", "flight", "petrol", "diesel", "fuel", "hpcl", "bpcl", "indian oil", "toll", "fastag", "parking", "bus", "auto"],
    categoryMatches: ["travel", "transport", "fuel", "commute"],
  },
  {
    keywords: ["amazon", "flipkart", "myntra", "ajio", "meesho", "nykaa", "mall", "shopping", "store"],
    categoryMatches: ["shopping", "lifestyle", "fashion"],
  },
  {
    keywords: ["netflix", "spotify", "prime", "hotstar", "youtube", "jio", "airtel", "vi ", "vodafone", "bsnl", "wifi", "broadband", "electricity", "bescom", "tata power", "water", "gas", "bill", "recharge", "rent"],
    categoryMatches: ["bill", "utilit", "rent", "subscription", "entertainment", "internet"],
  },
  {
    keywords: ["pharmacy", "apollo", "medplus", "1mg", "pharmeasy", "hospital", "clinic", "doctor", "dental", "medical"],
    categoryMatches: ["health", "medical", "pharmacy"],
  },
];

function detectDelimiter(headerLine) {
  const counts = {
    ",": (headerLine.match(/,/g) || []).length,
    ";": (headerLine.match(/;/g) || []).length,
    "\t": (headerLine.match(/\t/g) || []).length,
  };
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0] || ",";
}

/**
 * Parses CSV text into { headers: string[], rows: string[][] }
 */
export function parseCsvText(rawText) {
  const cleanText = String(rawText || "").replace(/^\uFEFF/, "");
  const lines = cleanText.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length === 0) return { headers: [], rows: [] };

  const delimiter = detectDelimiter(lines[0]);

  const parseLine = (line) => {
    const cells = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        cells.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  };

  const headers = parseLine(lines[0]).map((h, i) => h || `Column ${i + 1}`);
  const rows = lines.slice(1).map(parseLine);
  return { headers, rows };
}

export function autoGuessColumnMapping(headers = []) {
  const lower = headers.map((h) => h.toLowerCase().trim());

  const findIndex = (patterns) =>
    lower.findIndex((h) => patterns.some((p) => h === p || h.includes(p)));

  return {
    dateIndex: findIndex(["expense_date", "transaction date", "txn date", "value date", "date"]),
    noteIndex: findIndex(["note", "narration", "particulars", "description", "remarks", "merchant", "title", "details"]),
    amountIndex: findIndex(["debit", "withdrawal", "expense", "amount", "dr", "spent"]),
    creditIndex: findIndex(["credit", "deposit", "cr"]),
    categoryIndex: findIndex(["category", "tag", "type"]),
  };
}

export function parseFlexibleAmount(raw) {
  if (raw === null || raw === undefined) return null;
  const cleaned = String(raw)
    .replace(/[₹$€£,\s]/g, "")
    .replace(/(dr|cr)$/i, "")
    .trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (Number.isNaN(num) || num <= 0) return null;
  return Number(num.toFixed(2));
}

const toValidatedIsoDate = (year, month, day) => {
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) {
    return null;
  }
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) {
    return null;
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
};

export function parseFlexibleDate(raw, formatMode = "dmy") {
  if (!raw) return null;
  const text = String(raw).trim();
  if (!text) return null;

  // 1. YYYY-MM-DD (or YYYY/MM/DD or ISO timestamp)
  const ymd = text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/);
  if (ymd) {
    const [, y, m, d] = ymd;
    return toValidatedIsoDate(y, m, d);
  }

  // 2. DD MMM YYYY or DD-MMM-YYYY (e.g. 30 Nov 2026 or 05-Nov-26)
  const dMonY = text.match(/^(\d{1,2})[\s-/]([A-Za-z]{3,9})[\s-/](\d{2,4})$/);
  if (dMonY) {
    const [, d, monStr, yRaw] = dMonY;
    const m = MONTH_NAME_MAP[monStr.slice(0, 3).toLowerCase()];
    if (m) {
      const y = yRaw.length === 2 ? `20${yRaw}` : yRaw;
      return toValidatedIsoDate(y, m, d);
    }
  }

  // 3. DD/MM/YYYY or MM/DD/YYYY or DD-MM-YYYY
  const dmy = text.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
  if (dmy) {
    const p1 = Number(dmy[1]);
    const p2 = Number(dmy[2]);
    const y = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];

    let day;
    let month;
    if (formatMode === "mdy" && p1 <= 12 && p2 <= 31) {
      month = p1;
      day = p2;
    } else if (p1 > 12) {
      day = p1;
      month = p2;
    } else if (p2 > 12) {
      month = p1;
      day = p2;
    } else {
      day = p1;
      month = p2;
    }

    return toValidatedIsoDate(y, month, day);
  }

  return null;
}

export function matchCategoryForRow({ note = "", csvCategory = "", categories = [], fallbackCategoryId = "" }) {
  if (csvCategory) {
    const lowerCsv = csvCategory.trim().toLowerCase();
    const direct = categories.find(
      (c) => c.name.toLowerCase() === lowerCsv || c.name.toLowerCase().includes(lowerCsv)
    );
    if (direct) return String(direct.id);
  }

  const lowerNote = String(note || "").toLowerCase();
  if (lowerNote) {
    for (const rule of KEYWORD_CATEGORY_HINTS) {
      if (rule.keywords.some((kw) => lowerNote.includes(kw))) {
        const matchedCat = categories.find((c) => {
          const catLower = c.name.toLowerCase();
          return rule.categoryMatches.some((m) => catLower.includes(m));
        });
        if (matchedCat) return String(matchedCat.id);
      }
    }
  }

  return fallbackCategoryId ? String(fallbackCategoryId) : "";
}

export const SAMPLE_IMPORT_CSV = `Date,Description,Debit,Credit,Category
25/11/2026,Swiggy Dinner Order,480,,Food
26/11/2026,Uber Auto Ride,165,,Travel
27/11/2026,Monthly Salary Credit,,65000,
28/11/2026,Amazon Household Supplies,1240,,Shopping
29/11/2026,JioFiber Broadband Recharge,824,,Bills`;
