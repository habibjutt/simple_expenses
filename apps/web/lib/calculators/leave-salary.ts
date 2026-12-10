/**
 * UAE private-sector annual leave pay and leave balance (Federal Decree-Law No. 33 of 2021, Article 29).
 *
 * Entitlement:
 * - Service of 6 months or less: no statutory entitlement yet (the employer may still grant leave).
 * - More than 6 months but less than 1 year: 2 days for each completed month.
 * - 1 year or more: 30 days a year (2.5 a month), with part years pro rata.
 *
 * Pay:
 * - Leave taken during service is fully paid: basic salary plus contractual allowances.
 * - Cash for untaken leave when service ends is paid on basic salary only.
 *
 * Daily rate: monthly amount / 30 (most common) or x 12 / 365.
 *
 * Kept free of imports so it can be unit-tested with plain Node.
 */

/** Public URL of the full calculator page. */
export const LEAVE_SALARY_CALCULATOR_PATH = "/calculators/leave-salary-uae";

export type DailyRateMethod = "30" | "365";

export type LeaveSalaryInput = {
  /** Monthly basic salary in AED. */
  basicSalary: number;
  /** Monthly contractual allowances in AED (housing, transport and so on). 0 if none. */
  allowances: number;
  /** Leave days to price. */
  leaveDays: number;
  method: DailyRateMethod;
};

export type LeaveSalaryResult = {
  /** Basic + allowances. */
  monthlyWage: number;
  /** Daily full wage, for leave taken during service. */
  fullDailyRate: number;
  /** Daily basic wage, for cash in lieu of untaken leave at the end of service. */
  basicDailyRate: number;
  /** Pay for the leave days if taken as leave. */
  leavePay: number;
  /** Cash for the leave days if paid out when service ends. */
  encashment: number;
};

export type LeaveSalaryError = "invalid-salary" | "invalid-allowances" | "invalid-days";

export type LeaveEntitlementInput = {
  /** First day of employment, YYYY-MM-DD. */
  startDate: string;
  /** Date to count to (today, or the last working day), YYYY-MM-DD, inclusive. */
  endDate: string;
  /** Annual leave days already taken over the whole service. */
  daysTaken: number;
};

export type LeaveTier = "none" | "monthly" | "annual";

export type LeaveEntitlementResult = {
  totalDays: number;
  completedMonths: number;
  /** Service in years (decimal), as used for the 30-days-a-year rate. */
  serviceYears: number;
  tier: LeaveTier;
  earnedDays: number;
  daysTaken: number;
  /** Earned minus taken, never below 0. */
  balanceDays: number;
};

export type LeaveEntitlementError = "invalid-dates" | "end-before-start" | "invalid-taken";

const DAY_MS = 86_400_000;
const round2 = (n: number) => Math.round(n * 100) / 100;

function parseDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [, y, m, d] = match.map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    return null;
  }
  return date;
}

/** Adds calendar months, clamping to the month's last day (31 Jan + 1 month = 28/29 Feb). */
function addMonths(date: Date, months: number): Date {
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(date.getUTCDate(), lastDay)));
}

function completedMonthsBetween(start: Date, endExclusive: Date): number {
  let months =
    (endExclusive.getUTCFullYear() - start.getUTCFullYear()) * 12 +
    (endExclusive.getUTCMonth() - start.getUTCMonth());
  while (months > 0 && addMonths(start, months) > endExclusive) months -= 1;
  return Math.max(0, months);
}

/** Whole anniversaries plus remaining days / 365 (same method as the gratuity calculator). */
function calendarYears(start: Date, endExclusive: Date): number {
  const full = Math.floor(completedMonthsBetween(start, endExclusive) / 12);
  const anniversary = addMonths(start, full * 12);
  return full + (endExclusive.getTime() - anniversary.getTime()) / DAY_MS / 365;
}

export function dailyRate(monthly: number, method: DailyRateMethod): number {
  return method === "365" ? (monthly * 12) / 365 : monthly / 30;
}

export function calculateLeaveSalary(
  input: LeaveSalaryInput,
): { ok: true; result: LeaveSalaryResult } | { ok: false; error: LeaveSalaryError } {
  const { basicSalary, allowances, leaveDays, method } = input;
  if (!Number.isFinite(basicSalary) || basicSalary <= 0) return { ok: false, error: "invalid-salary" };
  if (!Number.isFinite(allowances) || allowances < 0) return { ok: false, error: "invalid-allowances" };
  if (!Number.isFinite(leaveDays) || leaveDays <= 0) return { ok: false, error: "invalid-days" };

  const monthlyWage = basicSalary + allowances;
  const fullDailyRate = dailyRate(monthlyWage, method);
  const basicDailyRate = dailyRate(basicSalary, method);

  return {
    ok: true,
    result: {
      monthlyWage,
      fullDailyRate: round2(fullDailyRate),
      basicDailyRate: round2(basicDailyRate),
      leavePay: round2(fullDailyRate * leaveDays),
      encashment: round2(basicDailyRate * leaveDays),
    },
  };
}

export function calculateLeaveEntitlement(
  input: LeaveEntitlementInput,
): { ok: true; result: LeaveEntitlementResult } | { ok: false; error: LeaveEntitlementError } {
  const start = parseDate(input.startDate);
  const end = parseDate(input.endDate);
  if (!start || !end) return { ok: false, error: "invalid-dates" };
  if (end < start) return { ok: false, error: "end-before-start" };
  const { daysTaken } = input;
  if (!Number.isFinite(daysTaken) || daysTaken < 0) return { ok: false, error: "invalid-taken" };

  const endExclusive = new Date(end.getTime() + DAY_MS);
  const totalDays = Math.round((endExclusive.getTime() - start.getTime()) / DAY_MS);
  const completedMonths = completedMonthsBetween(start, endExclusive);
  const serviceYears = calendarYears(start, endExclusive);

  // "More than six months": exactly six months of service is not yet enough.
  const overSixMonths = endExclusive > addMonths(start, 6);
  const tier: LeaveTier = completedMonths >= 12 ? "annual" : overSixMonths ? "monthly" : "none";
  const earned = tier === "annual" ? 30 * serviceYears : tier === "monthly" ? 2 * completedMonths : 0;
  const earnedDays = round2(earned);

  return {
    ok: true,
    result: {
      totalDays,
      completedMonths,
      serviceYears,
      tier,
      earnedDays,
      daysTaken,
      balanceDays: round2(Math.max(0, earnedDays - daysTaken)),
    },
  };
}

export const LEAVE_SALARY_ERROR_MESSAGES: Record<LeaveSalaryError, string> = {
  "invalid-salary": "Enter your monthly basic salary in AED.",
  "invalid-allowances": "Allowances can't be negative. Leave the box empty if you have none.",
  "invalid-days": "Enter the number of leave days.",
};

export const LEAVE_ENTITLEMENT_ERROR_MESSAGES: Record<LeaveEntitlementError, string> = {
  "invalid-dates": "Enter a valid start date and end date.",
  "end-before-start": "The end date must be on or after your start date.",
  "invalid-taken": "Days taken can't be negative.",
};
