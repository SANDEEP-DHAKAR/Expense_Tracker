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
    /\b(\d{1,2})[-\s](Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*[-\s,]*(20\d{2}|\d{2})?\b/i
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

  return "";
};

const extractAmountValue = (text) => {
  const patterns = [
    /(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i,
    /(?:debited\s+(?:by|with|for)|paid|spent|total(?:\s+amount)?|bill\s+amount|amt)\s*[:-]?\s*(?:rs\.?|inr|₹)?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i,
    /([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(?:rs\.?|inr|debited|paid)/i,
  ];

  for (const regex of patterns) {
    const match = text.match(regex);
    if (match?.[1]) {
      const numeric = Number(match[1].replace(/,/g, ""));
      if (Number.isFinite(numeric) && numeric > 0 && numeric < 100000000) {
        return String(numeric);
      }
    }
  }

  return "";
};

const cleanMerchant = (raw) =>
  String(raw || "")
    .replace(/\b(?:on|via|ref|utr|upi|txn|avl|bal|a\/c|ac)\b.*$/i, "")
    .replace(/[^a-zA-Z0-9\s&.'/-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);

const extractNoteText = (text) => {
  const merchantPatterns = [
    /(?:paid\s+to|sent\s+to|transferred\s+to|towards|merchant)\s*[:-]?\s*([^\n.;,]{2,60})/i,
    /\binfo\s*[:-]?\s*(?:upi\/[^/\n]+\/)?([^\n.;,]{2,60})/i,
    /\bat\s+([A-Z0-9][A-Za-z0-9\s&.'-]{2,45})(?:\s+on\b|\s+via\b|[.,\n]|$)/,
    /\bto\s+([A-Za-z][A-Za-z0-9\s&.'-]{2,45})(?:\s+on\b|\s+via\b|\s+ref\b|[.,\n]|$)/i,
  ];

  for (const regex of merchantPatterns) {
    const match = text.match(regex);
    if (match?.[1]) {
      const cleaned = cleanMerchant(match[1]);
      if (cleaned.length >= 2) {
        return cleaned;
      }
    }
  }

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 3 && !/^(dear|alert|update|total|date)/i.test(l));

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

export const parseUpiOrBillText = (rawText, categories = []) => {
  const normalized = String(rawText || "").trim();
  if (!normalized) {
    return {
      amount: "",
      expenseDate: "",
      note: "",
      categoryId: "",
      matchedFields: 0,
    };
  }

  const amount = extractAmountValue(normalized);
  const expenseDate = extractDateIso(normalized);
  const note = extractNoteText(normalized);
  const categoryId = suggestCategoryId(normalized, note, categories);

  const matchedFields = [amount, expenseDate, note, categoryId].filter(Boolean).length;

  return {
    amount,
    expenseDate,
    note,
    categoryId,
    matchedFields,
  };
};
