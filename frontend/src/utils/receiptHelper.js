const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const MAX_DATA_URL_LENGTH = 3400000;
const MAX_PDF_BYTES = 1572864; // 1.5 MB
const MAX_IMAGE_DIM = 1400;

const inferMimeType = (file) => {
  const rawType = String(file?.type || "").toLowerCase();
  if (rawType) return rawType;

  const lowerName = String(file?.name || "").toLowerCase();
  if (lowerName.endsWith(".pdf")) return "application/pdf";
  if (lowerName.endsWith(".png")) return "image/png";
  if (lowerName.endsWith(".webp")) return "image/webp";
  if (lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg")) {
    return "image/jpeg";
  }
  return "";
};

const readAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read selected file"));
    reader.readAsDataURL(file);
  });

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Invalid or corrupted image file"));
    img.src = src;
  });

export const formatFileSize = (bytes) => {
  const size = Number(bytes || 0);
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
};

export const compressAndReadReceiptFile = async (file) => {
  if (!file) {
    throw new Error("Please select a receipt file");
  }

  const mimeType = inferMimeType(file);
  const fileName = String(file.name || "receipt").slice(0, 180);

  if (mimeType === "application/pdf") {
    if (file.size > MAX_PDF_BYTES) {
      throw new Error("PDF receipts must be 1.5 MB or smaller");
    }
    const dataUrl = await readAsDataUrl(file);
    if (dataUrl.length > MAX_DATA_URL_LENGTH) {
      throw new Error("Encoded PDF is too large. Please upload a smaller PDF.");
    }
    return {
      fileName,
      mimeType: "application/pdf",
      fileSize: file.size || Math.round((dataUrl.length * 3) / 4),
      dataUrl,
    };
  }

  if (!ALLOWED_IMAGE_TYPES.has(mimeType)) {
    throw new Error("Please upload a JPG, PNG, WEBP image, or a PDF file");
  }

  if (file.size > 12 * 1024 * 1024) {
    throw new Error("Image file is too large (max 12 MB raw)");
  }

  const rawDataUrl = await readAsDataUrl(file);
  const img = await loadImage(rawDataUrl);

  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  if (width > MAX_IMAGE_DIM || height > MAX_IMAGE_DIM) {
    if (width >= height) {
      height = Math.round((height * MAX_IMAGE_DIM) / width);
      width = MAX_IMAGE_DIM;
    } else {
      width = Math.round((width * MAX_IMAGE_DIM) / height);
      height = MAX_IMAGE_DIM;
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Browser image compression is unavailable");
  }

  // Paint white backdrop in case PNG/WEBP has transparent background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  let compressed = canvas.toDataURL("image/jpeg", 0.78);
  if (compressed.length > 2200000) {
    compressed = canvas.toDataURL("image/jpeg", 0.62);
  }
  if (compressed.length > MAX_DATA_URL_LENGTH) {
    throw new Error("Compressed receipt still exceeds size limit. Try a smaller image.");
  }

  const cleanBaseName = fileName.replace(/\.[^/.]+$/, "");
  return {
    fileName: `${cleanBaseName || "receipt"}.jpg`.slice(0, 180),
    mimeType: "image/jpeg",
    fileSize: Math.round((compressed.length * 3) / 4),
    dataUrl: compressed,
  };
};

const MONTHS = {
  jan: "01",
  feb: "02",
  mar: "03",
  apr: "04",
  may: "05",
  jun: "06",
  jul: "07",
  aug: "08",
  sep: "09",
  sept: "09",
  oct: "10",
  nov: "11",
  dec: "12",
};

const pad2 = (value) => String(value).padStart(2, "0");

const extractDateIso = (text) => {
  const isoMatch = text.match(/\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    if (Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && Number(d) <= 31) {
      return `${y}-${pad2(m)}-${pad2(d)}`;
    }
  }

  const dmyMatch = text.match(/\b(\d{1,2})[-/](\d{1,2})[-/](20\d{2}|\d{2})\b/);
  if (dmyMatch) {
    const [, d, m, rawY] = dmyMatch;
    const y = rawY.length === 2 ? `20${rawY}` : rawY;
    if (Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && Number(d) <= 31) {
      return `${y}-${pad2(m)}-${pad2(d)}`;
    }
  }

  const textMonthMatch = text.match(
    /\b(\d{1,2})[-\s,]+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*[-\s,]*(20\d{2}|\d{2})?\b/i
  );
  if (textMonthMatch) {
    const [, d, mon, rawY] = textMonthMatch;
    const m = MONTHS[mon.toLowerCase()];
    const y = rawY
      ? rawY.length === 2
        ? `20${rawY}`
        : rawY
      : String(new Date().getFullYear());
    if (m && Number(d) >= 1 && Number(d) <= 31) {
      return `${y}-${m}-${pad2(d)}`;
    }
  }

  const mdyTextMatch = text.match(
    /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?,?\s*(20\d{2}|\d{2})?\b/i
  );
  if (mdyTextMatch) {
    const [, mon, d, rawY] = mdyTextMatch;
    const m = MONTHS[mon.toLowerCase()];
    const y = rawY
      ? rawY.length === 2
        ? `20${rawY}`
        : rawY
      : String(new Date().getFullYear());
    if (m && Number(d) >= 1 && Number(d) <= 31) {
      return `${y}-${m}-${pad2(d)}`;
    }
  }

  return "";
};

const extractAmountValue = (text) => {
  // First pass: high-confidence explicit patterns (SMS & payment confirmations)
  const directPatterns = [
    /(?:debited\s+(?:by|with|for)|paid|spent|grand\s+total|net\s+payable|amount\s+paid|total\s+payable|bill\s+amount|total\s+amount)\s*[:-]?\s*(?:rs\.?|inr|₹|\$|€|£)?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i,
    /(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(?:debited|paid|spent|sent|transferred)/i,
  ];

  for (const regex of directPatterns) {
    const match = text.match(regex);
    if (match?.[1]) {
      const numeric = Number(match[1].replace(/,/g, ""));
      if (Number.isFinite(numeric) && numeric > 0 && numeric < 10000000) {
        return String(numeric);
      }
    }
  }

  // Second pass: line-level context scoring for OCR receipts & screenshots
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const candidates = [];

  lines.forEach((line, idx) => {
    const lower = line.toLowerCase();
    // Skip lines that typically hold non-payable numbers
    if (
      /\b(?:avl\s*bal|available\s*bal|bal(?:ance)?|gstin|tin|fssai|mobile|mob|phone|tel|pin|utr|ref(?:\s*no)?|invoice\s*no|bill\s*no|order\s*id|txn\s*id|card\s*no)\b/i.test(
        lower
      )
    ) {
      return;
    }

    const matches = line.matchAll(/(?:rs\.?|inr|₹|\$|€|£)?\s*([0-9]{1,7}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?)/gi);
    for (const m of matches) {
      const raw = m[1];
      const val = Number(raw.replace(/,/g, ""));
      if (!Number.isFinite(val) || val <= 0 || val > 5000000) continue;
      // Skip likely years/PIN codes/phone fragments without decimals or currency sign
      const hasCurrency = /(?:rs\.?|inr|₹|\$|€|£)/i.test(m[0]);
      const hasDecimal = raw.includes(".");
      if (!hasCurrency && !hasDecimal && val >= 1900 && val <= 2099) continue;
      if (!hasCurrency && !hasDecimal && raw.replace(/,/g, "").length >= 6) continue;

      let score = 0;
      if (/\b(?:grand\s*total|net\s*payable|amount\s*paid|total\s*payable|you\s*paid|paid\s*successfully)\b/i.test(lower)) score += 12;
      else if (/\btotal\b/i.test(lower)) score += 8;
      if (/\b(?:debited|paid|amount|amt|bill)\b/i.test(lower)) score += 5;
      if (hasCurrency) score += 6;
      if (hasDecimal) score += 3;
      if (/\b(?:sub\s*total|subtotal|cgst|sgst|igst|tax|discount|round\s*off|qty|rate)\b/i.test(lower)) score -= 6;
      // Receipts usually put total near the bottom half
      if (idx > lines.length * 0.45) score += 1;

      candidates.push({ val, score });
    }
  });

  if (candidates.length > 0) {
    candidates.sort((a, b) => b.score - a.score || b.val - a.val);
    return String(candidates[0].val);
  }

  // Fallback currency pattern
  const fallbackMatch = text.match(/(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i);
  if (fallbackMatch?.[1]) {
    const numeric = Number(fallbackMatch[1].replace(/,/g, ""));
    if (Number.isFinite(numeric) && numeric > 0 && numeric < 10000000) {
      return String(numeric);
    }
  }

  return "";
};

const cleanMerchant = (raw) =>
  String(raw || "")
    .replace(/\b(?:on|via|ref|utr|upi|txn|avl|bal|a\/c|ac|paid|completed|transaction)\b.*$/i, "")
    .replace(/[^a-zA-Z0-9\s&.'/-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);

const NOISE_HEADER_REGEX =
  /^(?:dear|alert|update|total|date|tax\s*invoice|invoice|receipt|bill\s*of\s*supply|gstin|gst|fssai|welcome|thank\s*you|payment\s*successful|transaction\s*successful|paid\s*successfully|upi\s*transaction|google\s*pay|phonepe|paytm|bhim|completed|from|bank|powered\s*by|\+?\d[\d\s-]{6,})$/i;

const extractNoteText = (text) => {
  const merchantPatterns = [
    /(?:paid\s+to|sent\s+to|payment\s+to|transferred\s+to|towards|merchant(?:\s+name)?)\s*[:-]?\s*([^\n.;,]{2,60})/i,
    /\binfo\s*[:-]?\s*(?:upi\/[^/\n]+\/)?([^\n.;,]{2,60})/i,
    /\bat\s+([A-Z0-9][A-Za-z0-9\s&.'-]{2,45})(?:\s+on\b|\s+via\b|[.,\n]|$)/,
    /\bto\s+([A-Za-z][A-Za-z0-9\s&.'-]{2,45})(?:\s+on\b|\s+via\b|\s+ref\b|[.,\n]|$)/i,
  ];

  for (const regex of merchantPatterns) {
    const match = text.match(regex);
    if (match?.[1]) {
      const cleaned = cleanMerchant(match[1]);
      if (cleaned.length >= 2 && !NOISE_HEADER_REGEX.test(cleaned)) {
        return cleaned;
      }
    }
  }

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => {
      if (l.length < 3 || l.length > 60) return false;
      if (NOISE_HEADER_REGEX.test(l)) return false;
      if (/^[\d\s.,₹$:/-]+$/.test(l)) return false;
      if (/\b(?:gstin|invoice|tel|ph:|mob:|www\.|http)\b/i.test(l)) return false;
      return /[a-zA-Z]{2,}/.test(l);
    });

  if (lines.length > 0) {
    return cleanMerchant(lines[0]);
  }

  return "";
};

const CATEGORY_HINTS = [
  {
    categoryTerms: ["food", "dining", "grocer", "snack", "cafe", "meal"],
    textTerms: [
      "swiggy",
      "zomato",
      "blinkit",
      "zepto",
      "instamart",
      "bigbasket",
      "restaurant",
      "cafe",
      "coffee",
      "chai",
      "pizza",
      "burger",
      "biryani",
      "bakery",
      "dhaba",
      "food",
      "grocery",
      "supermarket",
    ],
  },
  {
    categoryTerms: ["travel", "transport", "fuel", "commute", "auto", "cab"],
    textTerms: [
      "uber",
      "ola",
      "rapido",
      "metro",
      "irctc",
      "indigo",
      "petrol",
      "diesel",
      "hpcl",
      "bpcl",
      "iocl",
      "shell",
      "fastag",
      "toll",
      "parking",
      "cab",
      "flight",
      "train",
    ],
  },
  {
    categoryTerms: ["shop", "cloth", "fashion", "personal"],
    textTerms: [
      "amazon",
      "flipkart",
      "myntra",
      "ajio",
      "meesho",
      "nykaa",
      "reliance digital",
      "croma",
      "decathlon",
      "dmart",
      "mall",
    ],
  },
  {
    categoryTerms: ["bill", "util", "recharge", "internet", "electric", "wifi"],
    textTerms: [
      "airtel",
      "jio",
      "vi ",
      "vodafone",
      "bsnl",
      "act fibernet",
      "bescom",
      "mahavitaran",
      "tata power",
      "adani",
      "electricity",
      "gas",
      "water bill",
      "broadband",
      "recharge",
      "postpaid",
      "dth",
    ],
  },
  {
    categoryTerms: ["health", "med", "pharma", "doctor"],
    textTerms: [
      "apollo",
      "1mg",
      "pharmeasy",
      "medplus",
      "netmeds",
      "pharmacy",
      "clinic",
      "hospital",
      "diagnostic",
      "pathology",
      "doctor",
      "medical",
    ],
  },
  {
    categoryTerms: ["entertain", "movie", "subscript", "stream"],
    textTerms: [
      "bookmyshow",
      "pvr",
      "inox",
      "netflix",
      "spotify",
      "amazon prime",
      "hotstar",
      "youtube",
      "sony",
      "zee5",
    ],
  },
  {
    categoryTerms: ["rent", "home", "house", "housing"],
    textTerms: ["rent", "nobroker", "society", "maintenance", "landlord"],
  },
];

export const suggestCategoryId = (rawText, noteText, categories = []) => {
  if (!Array.isArray(categories) || categories.length === 0) return "";
  const haystack = `${rawText || ""} ${noteText || ""}`.toLowerCase();

  for (const hint of CATEGORY_HINTS) {
    const textMatched = hint.textTerms.some((term) => haystack.includes(term));
    if (!textMatched) continue;

    const matchedCategory = categories.find((cat) => {
      const catName = String(cat?.name || "").toLowerCase();
      return hint.categoryTerms.some((cTerm) => catName.includes(cTerm));
    });

    if (matchedCategory) {
      return String(matchedCategory.id);
    }
  }

  return "";
};

export const suggestAccountId = (rawText, accounts = []) => {
  if (!Array.isArray(accounts) || accounts.length === 0) return "";
  const lower = String(rawText || "").toLowerCase();

  // Direct account name match first (e.g. "HDFC", "ICICI", "SBI")
  const namedMatch = accounts.find((acc) => {
    const accName = String(acc?.name || "").trim().toLowerCase();
    return accName.length >= 3 && lower.includes(accName);
  });
  if (namedMatch) return String(namedMatch.id);

  // Payment mode heuristic match
  if (/\b(?:upi|gpay|google\s*pay|phonepe|paytm|bhim|vpa)\b/i.test(lower)) {
    const upiAcc = accounts.find(
      (a) => a.type === "upi" || /upi/i.test(a.name || "")
    );
    if (upiAcc) return String(upiAcc.id);
  }

  if (/\b(?:credit\s*card|visa|mastercard|rupay\s*credit|amex)\b/i.test(lower)) {
    const cardAcc = accounts.find(
      (a) => a.type === "credit_card" || /card/i.test(a.name || "")
    );
    if (cardAcc) return String(cardAcc.id);
  }

  if (/\b(?:debit\s*card|neft|imps|rtgs|netbanking|bank\s*a\/c|a\/c)\b/i.test(lower)) {
    const bankAcc = accounts.find((a) => a.type === "bank");
    if (bankAcc) return String(bankAcc.id);
  }

  if (/\bcash\b/i.test(lower)) {
    const cashAcc = accounts.find(
      (a) => a.type === "cash" || /cash/i.test(a.name || "")
    );
    if (cashAcc) return String(cashAcc.id);
  }

  return "";
};

export const parseUpiOrBillText = (rawText, categories = [], accounts = []) => {
  const normalized = String(rawText || "").trim();
  if (!normalized) {
    return {
      amount: "",
      expenseDate: "",
      note: "",
      categoryId: "",
      accountId: "",
      matchedFields: 0,
    };
  }

  const amount = extractAmountValue(normalized);
  const expenseDate = extractDateIso(normalized);
  const note = extractNoteText(normalized);
  const categoryId = suggestCategoryId(normalized, note, categories);
  const accountId = suggestAccountId(normalized, accounts);

  const matchedFields = [amount, expenseDate, note, categoryId, accountId].filter(
    Boolean
  ).length;

  return {
    amount,
    expenseDate,
    note,
    categoryId,
    accountId,
    matchedFields,
  };
};

export const scanReceiptImageWithOcr = async (imageSource, { onProgress } = {}) => {
  if (!imageSource) {
    throw new Error("No receipt image provided for OCR scan");
  }

  const { createWorker } = await import("tesseract.js");
  let worker = null;

  try {
    worker = await createWorker("eng", 1, {
      logger: (msg) => {
        if (msg?.status === "recognizing text" && typeof msg.progress === "number") {
          onProgress?.(Math.round(msg.progress * 100));
        }
      },
    });

    const result = await worker.recognize(imageSource);
    const text = String(result?.data?.text || "").trim();
    const confidence = Math.round(Number(result?.data?.confidence || 0));

    return {
      text,
      confidence,
    };
  } finally {
    if (worker) {
      await worker.terminate().catch(() => {});
    }
  }
};
