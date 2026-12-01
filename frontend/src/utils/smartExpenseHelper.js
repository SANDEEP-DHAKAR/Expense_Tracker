const KEYWORD_GROUPS = [
  {
    keywords: ["chai", "tea", "coffee", "cafe", "zomato", "swiggy", "lunch", "dinner", "breakfast", "snack", "biryani", "pizza", "burger", "samosa", "restaurant", "hotel", "khana", "food"],
    categoryHints: ["food", "dining", "eat", "restaurant", "meal"],
  },
  {
    keywords: ["petrol", "diesel", "fuel", "cng", "pump", "hp", "indian oil", "bharat petroleum"],
    categoryHints: ["fuel", "petrol", "transport", "vehicle", "travel"],
  },
  {
    keywords: ["uber", "ola", "rapido", "metro", "auto", "rickshaw", "bus", "train", "irctc", "flight", "cab", "parking", "toll"],
    categoryHints: ["travel", "transport", "commute", "cab"],
  },
  {
    keywords: ["milk", "doodh", "sabzi", "vegetable", "fruit", "blinkit", "zepto", "instamart", "bigbasket", "dmart", "kirana", "grocery", "grocer", "atta", "rice"],
    categoryHints: ["grocer", "supermarket", "kitchen", "household"],
  },
  {
    keywords: ["rent", "electricity", "bijli", "water", "gas", "cylinder", "wifi", "broadband", "jio", "airtel", "vi", "recharge", "dth", "bill", "emi", "maintenance"],
    categoryHints: ["bill", "utilit", "rent", "recharge", "emi", "housing"],
  },
  {
    keywords: ["amazon", "flipkart", "myntra", "ajio", "meesho", "clothes", "shoes", "shirt", "shopping", "mall"],
    categoryHints: ["shop", "cloth", "fashion", "lifestyle"],
  },
  {
    keywords: ["medicine", "dawai", "pharmacy", "apollo", "pharmeasy", "1mg", "doctor", "clinic", "hospital", "checkup", "gym", "fitness"],
    categoryHints: ["health", "medic", "doctor", "fitness"],
  },
  {
    keywords: ["movie", "pvr", "inox", "netflix", "hotstar", "prime", "spotify", "youtube", "game", "outing"],
    categoryHints: ["entertain", "movie", "ott", "leisure", "fun"],
  },
  {
    keywords: ["book", "course", "udemy", "tuition", "fees", "stationery", "pen", "college", "exam"],
    categoryHints: ["educat", "study", "book", "learn"],
  },
];

export function guessCategoryFromNote(note, categories = []) {
  if (!note || !Array.isArray(categories) || categories.length === 0) {
    return null;
  }

  const lowerNote = String(note).toLowerCase().trim();
  if (lowerNote.length < 2) return null;

  // Direct category name substring match first
  const direct = categories.find((cat) =>
    lowerNote.includes(String(cat.name || "").toLowerCase())
  );
  if (direct) return direct;

  // Keyword group match
  for (const group of KEYWORD_GROUPS) {
    const hasKeyword = group.keywords.some((kw) => lowerNote.includes(kw));
    if (!hasKeyword) continue;

    const matchedCat = categories.find((cat) => {
      const catName = String(cat.name || "").toLowerCase();
      return group.categoryHints.some((hint) => catName.includes(hint));
    });

    if (matchedCat) return matchedCat;
  }

  return null;
}

export function getFrequentExpenses(expenses = [], limit = 4) {
  if (!Array.isArray(expenses) || expenses.length === 0) return [];

  const buckets = new Map();
  for (const exp of expenses.slice(0, 120)) {
    const rawNote = String(exp.note || "").trim();
    const amount = Number(exp.amount || 0);
    if (!rawNote || amount <= 0) continue;

    const key = `${rawNote.toLowerCase()}::${Math.round(amount)}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      buckets.set(key, {
        note: rawNote,
        amount,
        categoryId: exp.category_id ? String(exp.category_id) : "",
        accountId: exp.account_id ? String(exp.account_id) : "",
        count: 1,
      });
    }
  }

  return Array.from(buckets.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}
