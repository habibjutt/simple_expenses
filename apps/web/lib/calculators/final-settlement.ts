/**
 * UAE private-sector final settlement (Federal Decree-Law No. 33 of 2021).
 *
 * Adds up what an employee is owed when the job ends:
 * - Salary for days worked and not yet paid: full wage (basic + allowances).
 * - End-of-service gratuity (Article 51): worked out by calculateGratuity in ./gratuity
 *   and passed in, so this file stays import-free.
 * - Cash for untaken annual leave (Article 29): basic salary only.
 * - Notice pay in lieu (Article 43): notice is 30 to 90 days, paid on the last full wage.
 *   The side that doesn't give or serve notice pays it to the other.
 * - Other dues (overtime, commission) and amounts the employee owes the employer.
 *
 * The employer must pay everything within 14 days of the contract ending.
 *
 * Kept free of imports so it can be unit-tested with plain Node.
 */

/** Public URL of the full calculator page. */
export const FINAL_SETTLEMENT_CALCULATOR_PATH = "/calculators/final-settlement-uae";

/** Days the employer has to pay all dues after the contract ends. */
export const SETTLEMENT_PAYMENT_DAYS = 14;
export const MIN_NOTICE_DAYS = 30;
export const MAX_NOTICE_DAYS = 90;

export type DailyRateMethod = "30" | "365";

/**
 * "served": notice worked (or waived by both sides), nothing extra either way.
 * "employer-pays": the employer ended the job without letting you work the notice.
 * "employee-pays": you left without serving notice, so its value is deducted.
 */
export type NoticeStatus = "served" | "employer-pays" | "employee-pays";

export type FinalSettlementInput = {
  /** Monthly basic salary in AED. */
  basicSalary: number;
  /** Monthly contractual allowances in AED. 0 if none. */
  allowances: number;
  method: DailyRateMethod;
  /** End-of-service gratuity in AED, from calculateGratuity (0 if under a year). */
  gratuity: number;
  /** Untaken annual leave days to be paid out. */
  unusedLeaveDays: number;
  /** Days worked that haven't been paid yet (usually the days in the final month). */
  unpaidSalaryDays: number;
  notice: NoticeStatus;
  /** Notice days not served, used when notice is not "served". */
  noticeDays: number;
  /** Other pay still owed: overtime, commission, bonus. */
  otherDues: number;
  /** Amounts owed to the employer: loans, advances. */
  deductions: number;
};

export type FinalSettlementResult = {
  monthlyWage: number;
  fullDailyRate: number;
  basicDailyRate: number;
  salaryOwed: number;
  gratuity: number;
  leaveEncashment: number;
  /** Notice pay owed to the employee (0 unless the employer pays). */
  noticeToEmployee: number;
  /** Notice compensation owed by the employee (0 unless the employee pays). */
  noticeFromEmployee: number;
  otherDues: number;
  deductions: number;
  /** Everything owed to the employee before deductions. */
  grossDue: number;
  /** grossDue minus notice owed by the employee and deductions. Can be negative. */
  net: number;
};

export type FinalSettlementError =
  | "invalid-salary"
  | "invalid-allowances"
  | "invalid-gratuity"
  | "invalid-leave"
  | "invalid-salary-days"
  | "invalid-notice"
  | "invalid-other"
  | "invalid-deductions";

const DAY_MS = 86_400_000;
const round2 = (n: number) => Math.round(n * 100) / 100;
const nonNegative = (n: number) => Number.isFinite(n) && n >= 0;

function dailyRate(monthly: number, method: DailyRateMethod): number {
  return method === "365" ? (monthly * 12) / 365 : monthly / 30;
}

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

/** Latest date the employer should pay, YYYY-MM-DD: the last working day + 14 days. */
export function settlementDeadline(lastWorkingDay: string): string | null {
  const end = parseDate(lastWorkingDay);
  if (!end) return null;
  return new Date(end.getTime() + SETTLEMENT_PAYMENT_DAYS * DAY_MS).toISOString().slice(0, 10);
}

/** Days worked in the final month, counted from the 1st up to the last working day. */
export function daysWorkedInFinalMonth(lastWorkingDay: string): number | null {
  const end = parseDate(lastWorkingDay);
  return end ? end.getUTCDate() : null;
}

export function calculateFinalSettlement(
  input: FinalSettlementInput,
): { ok: true; result: FinalSettlementResult } | { ok: false; error: FinalSettlementError } {
  const { basicSalary, allowances, method, gratuity, unusedLeaveDays, unpaidSalaryDays, notice, noticeDays } =
    input;

  if (!Number.isFinite(basicSalary) || basicSalary <= 0) return { ok: false, error: "invalid-salary" };
  if (!nonNegative(allowances)) return { ok: false, error: "invalid-allowances" };
  if (!nonNegative(gratuity)) return { ok: false, error: "invalid-gratuity" };
  if (!nonNegative(unusedLeaveDays)) return { ok: false, error: "invalid-leave" };
  if (!nonNegative(unpaidSalaryDays) || unpaidSalaryDays > 31) {
    return { ok: false, error: "invalid-salary-days" };
  }
  if (notice !== "served" && (!nonNegative(noticeDays) || noticeDays > MAX_NOTICE_DAYS)) {
    return { ok: false, error: "invalid-notice" };
  }
  if (!nonNegative(input.otherDues)) return { ok: false, error: "invalid-other" };
  if (!nonNegative(input.deductions)) return { ok: false, error: "invalid-deductions" };

  const monthlyWage = basicSalary + allowances;
  const fullDaily = dailyRate(monthlyWage, method);
  const basicDaily = dailyRate(basicSalary, method);

  const salaryOwed = round2(fullDaily * unpaidSalaryDays);
  const leaveEncashment = round2(basicDaily * unusedLeaveDays);
  const noticeValue = notice === "served" ? 0 : round2(fullDaily * noticeDays);
  const noticeToEmployee = notice === "employer-pays" ? noticeValue : 0;
  const noticeFromEmployee = notice === "employee-pays" ? noticeValue : 0;
  const otherDues = round2(input.otherDues);
  const deductions = round2(input.deductions);
  const grat = round2(gratuity);

  const grossDue = round2(salaryOwed + grat + leaveEncashment + noticeToEmployee + otherDues);
  const net = round2(grossDue - noticeFromEmployee - deductions);

  return {
    ok: true,
    result: {
      monthlyWage,
      fullDailyRate: round2(fullDaily),
      basicDailyRate: round2(basicDaily),
      salaryOwed,
      gratuity: grat,
      leaveEncashment,
      noticeToEmployee,
      noticeFromEmployee,
      otherDues,
      deductions,
      grossDue,
      net,
    },
  };
}

export const FINAL_SETTLEMENT_ERROR_MESSAGES: Record<FinalSettlementError, string> = {
  "invalid-salary": "Enter your monthly basic salary in AED.",
  "invalid-allowances": "Allowances can't be negative. Leave the box empty if you have none.",
  "invalid-gratuity": "Check your gratuity details.",
  "invalid-leave": "Unused leave days can't be negative.",
  "invalid-salary-days": "Unpaid salary days must be between 0 and 31.",
  "invalid-notice": `Notice days must be between 0 and ${MAX_NOTICE_DAYS}.`,
  "invalid-other": "Other amounts owed to you can't be negative.",
  "invalid-deductions": "Deductions can't be negative.",
};
