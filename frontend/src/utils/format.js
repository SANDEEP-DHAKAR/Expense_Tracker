const CURRENCY_LOCALE_MAP = {
  INR: "en-IN",
  USD: "en-US",
  EUR: "de-DE",
  GBP: "en-GB",
};

const getActiveCurrencyConfig = () => {
  try {
    const currency = localStorage.getItem("app_currency") || "INR";
    const locale =
      localStorage.getItem("app_locale") ||
      CURRENCY_LOCALE_MAP[currency] ||
      "en-IN";
    return { currency, locale };
  } catch {
    return { currency: "INR", locale: "en-IN" };
  }
};

export function setCurrencyPreferences(currency = "INR", locale) {
  const cleanCurrency = String(currency || "INR").toUpperCase();
  const resolvedLocale =
    locale || CURRENCY_LOCALE_MAP[cleanCurrency] || "en-IN";
  try {
    localStorage.setItem("app_currency", cleanCurrency);
    localStorage.setItem("app_locale", resolvedLocale);
  } catch {
    // Ignore storage errors
  }
}

export const currencyFormatter = {
  format: (value) => formatCurrency(value, false),
};

export const compactCurrencyFormatter = {
  format: (value) => formatCurrency(value, true),
};

export function formatCurrency(value, compact = false) {
  const amount = Number(value || 0);
  const { currency, locale } = getActiveCurrencyConfig();
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    ...(compact ? { notation: "compact", maximumFractionDigits: 1 } : { maximumFractionDigits: 0 }),
  }).format(amount);
}

export function formatDate(value) {
  if (!value) return "No date";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "No date";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatInputDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
      return value.slice(0, 10);
    }
    return "";
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
