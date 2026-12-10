import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// ---------------------------------------------------------------------------
// Currency
// ---------------------------------------------------------------------------

export const CURRENCY_LOCALE_MAP: Record<string, string> = {
  AED: "en-AE",
  USD: "en-US",
  EUR: "de-DE",
  GBP: "en-GB",
  SAR: "ar-SA",
  KWD: "ar-KW",
  BHD: "ar-BH",
  OMR: "ar-OM",
  QAR: "ar-QA",
  INR: "en-IN",
  PKR: "ur-PK",
  EGP: "ar-EG",
  CAD: "en-CA",
  AUD: "en-AU",
  JPY: "ja-JP",
  CHF: "de-CH",
  CNY: "zh-CN",
  SGD: "en-SG",
};

/**
 * Formats a number as currency using Intl.NumberFormat.
 * @param amount - The amount to format
 * @param currency - ISO 4217 currency code: the account's own, or the user's
 *   preferred currency. Required, so nothing silently falls back to one currency.
 */
export function formatCurrency(amount: number, currency: string): string {
  const locale = CURRENCY_LOCALE_MAP[currency] ?? "en-AE";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
  }).format(amount);
}

// ---------------------------------------------------------------------------
// Date helpers
// ---------------------------------------------------------------------------

/** Returns "Jan 2025", "Feb 2025" etc. */
export function formatMonthYear(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

/** Returns "15 Jan 2025" */
export function formatDate(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
}

/** Returns "Jan 15" */
export function formatShortDate(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** Returns an ISO date string "YYYY-MM-DD" in local time */
export function toLocalISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// Transaction dates are stored as UTC midnight of the calendar day the user
// picked (see toLocalISODate), so their UTC fields hold that day in every time
// zone. Show, group and filter them with the UTC helpers below. The local-time
// formatters above are right for real timestamps (createdAt, paidAt) but show
// a UTC-midnight date a day early west of Greenwich.

/**
 * Returns the UTC calendar day of a date as "YYYY-MM-DD". The strings sort by
 * date, so this also works as a grouping key.
 */
export function toUTCISODate(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Returns "Jan 15" for the UTC calendar day of a date */
export function formatShortDateUTC(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  // Local midnight on that day, so formatShortDate shows it in any time zone
  return formatShortDate(
    new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
  );
}

// ---------------------------------------------------------------------------
// Number helpers
// ---------------------------------------------------------------------------

/** Clamps a value between min and max */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Returns a percentage string like "42%" */
export function formatPercent(value: number, total: number): string {
  if (total === 0) return "0%";
  return `${Math.round((value / total) * 100)}%`;
}
