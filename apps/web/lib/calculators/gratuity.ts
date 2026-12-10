/**
 * UAE private-sector end-of-service gratuity (Federal Decree-Law No. 33 of 2021, Article 51).
 *
 * - No gratuity before one full year of service.
 * - 21 days of basic wage for each of the first 5 years, 30 days for each year after.
 * - Part years count pro rata once the first year is complete.
 * - Unpaid leave days are not counted as service.
 * - Total capped at two years' basic wage (24 x monthly basic).
 * - Resignation no longer reduces gratuity (old 1/3, 2/3 rule removed on 2 Feb 2022).
 *
 * Kept free of imports so it can be unit-tested with plain Node.
 * Rules must stay in step with the blog post /blog/gratuity-calculation-uae.
 */

/** Public URL of the full calculator page. */
export const GRATUITY_CALCULATOR_PATH = "/calculators/gratuity-uae";

export type DailyRateMethod = "30" | "365";

export type GratuityInput = {
  /** Monthly basic salary in AED (excludes housing, transport and other allowances). */
  basicSalary: number;
  /** First day of employment, YYYY-MM-DD. */
  startDate: string;
  /** Last working day, YYYY-MM-DD (inclusive). */
  endDate: string;
  /** Days of unpaid leave or unpaid absence during employment. */
  unpaidLeaveDays: number;
  /** "30": basic / 30 (most common). "365": basic x 12 / 365 (some payroll teams and courts). */
  method: DailyRateMethod;
};

export type GratuityResult = {
  /** Calendar days from start date to last working day, inclusive. */
  totalDays: number;
  unpaidLeaveDays: number;
  /** Years of service after removing unpaid leave (decimal). */
  serviceYears: number;
  eligible: boolean;
  dailyRate: number;
  yearsAt21: number;
  yearsAt30: number;
  daysAt21: number;
  daysAt30: number;
  gratuityDays: number;
  /** Amount before the two-year cap. */
  uncappedAmount: number;
  /** Two years' basic wage. */
  cap: number;
  capApplied: boolean;
  /** Final gratuity in AED, rounded to 2 decimals. */
  amount: number;
};

export type GratuityError =
  | "invalid-salary"
  | "invalid-dates"
  | "end-before-start"
  | "invalid-unpaid-leave";

const DAY_MS = 86_400_000;
const round2 = (n: number) => Math.round(n * 100) / 100;

function parseDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [, y, m, d] = match.map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  // Reject dates JS silently rolls over, e.g. 2025-02-30.
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    return null;
  }
  return date;
}

function addYears(date: Date, years: number): Date {
  const d = new Date(date.getTime());
  d.setUTCFullYear(d.getUTCFullYear() + years);
  return d;
}

/**
 * Whole anniversaries plus the remaining days / 365, so a start of 1 Jan 2022 and
 * a last day of 31 Dec 2025 is exactly 4 years (leap days do not leak into the result).
 */
function calendarYears(start: Date, endExclusive: Date): number {
  let full = endExclusive.getUTCFullYear() - start.getUTCFullYear();
  if (addYears(start, full) > endExclusive) full -= 1;
  const remainder = (endExclusive.getTime() - addYears(start, full).getTime()) / DAY_MS;
  return full + remainder / 365;
}

export function calculateGratuity(
  input: GratuityInput,
): { ok: true; result: GratuityResult } | { ok: false; error: GratuityError } {
  const { basicSalary, unpaidLeaveDays, method } = input;

  if (!Number.isFinite(basicSalary) || basicSalary <= 0) {
    return { ok: false, error: "invalid-salary" };
  }
  const start = parseDate(input.startDate);
  const end = parseDate(input.endDate);
  if (!start || !end) return { ok: false, error: "invalid-dates" };
  if (end < start) return { ok: false, error: "end-before-start" };

  const endExclusive = new Date(end.getTime() + DAY_MS);
  const totalDays = Math.round((endExclusive.getTime() - start.getTime()) / DAY_MS);

  if (
    !Number.isFinite(unpaidLeaveDays) ||
    unpaidLeaveDays < 0 ||
    !Number.isInteger(unpaidLeaveDays) ||
    unpaidLeaveDays >= totalDays
  ) {
    return { ok: false, error: "invalid-unpaid-leave" };
  }

  const serviceYears = Math.max(0, calendarYears(start, endExclusive) - unpaidLeaveDays / 365);
  const eligible = serviceYears >= 1;

  const dailyRate = method === "365" ? (basicSalary * 12) / 365 : basicSalary / 30;

  const yearsAt21 = eligible ? Math.min(serviceYears, 5) : 0;
  const yearsAt30 = eligible ? Math.max(serviceYears - 5, 0) : 0;
  const daysAt21 = yearsAt21 * 21;
  const daysAt30 = yearsAt30 * 30;
  const gratuityDays = daysAt21 + daysAt30;

  const uncappedAmount = gratuityDays * dailyRate;
  const cap = basicSalary * 24;
  const capApplied = uncappedAmount > cap;

  return {
    ok: true,
    result: {
      totalDays,
      unpaidLeaveDays,
      serviceYears,
      eligible,
      dailyRate,
      yearsAt21,
      yearsAt30,
      daysAt21,
      daysAt30,
      gratuityDays,
      uncappedAmount: round2(uncappedAmount),
      cap,
      capApplied,
      amount: round2(capApplied ? cap : uncappedAmount),
    },
  };
}

export const GRATUITY_ERROR_MESSAGES: Record<GratuityError, string> = {
  "invalid-salary": "Enter your monthly basic salary in AED.",
  "invalid-dates": "Enter a valid start date and last working day.",
  "end-before-start": "Your last working day must be on or after your start date.",
  "invalid-unpaid-leave": "Unpaid leave must be a whole number of days, shorter than your total service.",
};
