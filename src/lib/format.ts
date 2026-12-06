/** Weekdays in display order (Monday first). day matches the database: 0 = Sunday ... 6 = Saturday. */
export const DAYS: { day: number; label: string }[] = [
  { day: 1, label: "Monday" }, { day: 2, label: "Tuesday" }, { day: 3, label: "Wednesday" },
  { day: 4, label: "Thursday" }, { day: 5, label: "Friday" }, { day: 6, label: "Saturday" },
  { day: 0, label: "Sunday" },
];

export const CURRENCIES = ["gbp", "eur", "usd", "mad", "aed", "jpy", "aud", "cad", "chf"] as const;

/** Currencies with no minor unit (amounts are still stored in the smallest unit). */
const ZERO_DECIMAL = new Set(["jpy", "krw", "vnd", "clp", "xof", "xaf"]);
export const minorUnits = (currency: string) => (ZERO_DECIMAL.has(currency.toLowerCase()) ? 1 : 100);

export const money = (cents: number, currency = "gbp") => {
  try {
    return new Intl.NumberFormat("en-GB", { style: "currency", currency: currency.toUpperCase() }).format(cents / minorUnits(currency));
  } catch {
    return `${(cents / minorUnits(currency)).toFixed(2)} ${currency.toUpperCase()}`;
  }
};

/** Parse a money amount typed by the owner ("12.50") into the smallest unit. NaN if invalid. */
export const toCents = (value: string, currency = "gbp") => {
  const v = value.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(v)) return NaN;
  return Math.round(Number(v) * minorUnits(currency));
};
export const fromCents = (cents: number, currency = "gbp") => String(cents / minorUnits(currency));

export const currencySymbol = (currency: string) => {
  try {
    return new Intl.NumberFormat("en-GB", { style: "currency", currency: currency.toUpperCase() })
      .formatToParts(0).find((p) => p.type === "currency")?.value ?? currency.toUpperCase();
  } catch {
    return currency.toUpperCase();
  }
};

/** Slug rules shared with the database CHECK constraint. */
export const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const slugError = (slug: string) => {
  if (slug.length < 3 || slug.length > 60) return "Use between 3 and 60 characters.";
  if (!SLUG_RE.test(slug)) return "Use lowercase letters, numbers and single dashes (not at the start or end).";
  return "";
};

/** Same-origin path to return to after login, or null if unsafe. */
export const safeRedirect = (v: unknown) =>
  typeof v === "string" && v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : null;
