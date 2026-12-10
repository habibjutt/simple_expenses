/**
 * UAE private-sector overtime pay (Federal Decree-Law No. 33 of 2021, Article 19).
 *
 * - Hourly rate is based on basic salary: basic / 30 (or x 12 / 365) / normal daily hours.
 * - Ordinary overtime: hourly rate + at least 25%.
 * - Overtime between 10 pm and 4 am: hourly rate + at least 50% (not for shift workers).
 * - Work on the contractual rest day: a substitute rest day, or hourly rate + at least 50%.
 * - Overtime is limited to 2 hours a day; normal hours are 8 a day / 48 a week.
 *
 * The percentages are legal minimums: a contract may pay more.
 * Kept free of imports so it can be unit-tested with plain Node.
 */

/** Public URL of the full calculator page. */
export const OVERTIME_CALCULATOR_PATH = "/calculators/overtime-uae";

export type DailyRateMethod = "30" | "365";

export const OVERTIME_RATES = { regular: 0.25, night: 0.5, restDay: 0.5 } as const;

export const NORMAL_DAILY_HOURS = 8;
export const MAX_OVERTIME_HOURS_PER_DAY = 2;

export type OvertimeInput = {
  /** Monthly basic salary in AED. */
  basicSalary: number;
  /** Normal working hours a day under the contract (8 by default). */
  dailyHours: number;
  /** Ordinary overtime hours. */
  regularHours: number;
  /** Overtime hours worked between 10 pm and 4 am. */
  nightHours: number;
  /** Hours worked on the rest day, if paid rather than given a day off. */
  restDayHours: number;
  method: DailyRateMethod;
};

export type OvertimeLine = { hours: number; rate: number; amount: number };

export type OvertimeResult = {
  dailyRate: number;
  hourlyRate: number;
  regular: OvertimeLine;
  night: OvertimeLine;
  restDay: OvertimeLine;
  totalHours: number;
  total: number;
};

export type OvertimeError = "invalid-salary" | "invalid-daily-hours" | "invalid-hours" | "no-hours";

const round2 = (n: number) => Math.round(n * 100) / 100;
const validHours = (n: number) => Number.isFinite(n) && n >= 0;

export function calculateOvertime(
  input: OvertimeInput,
): { ok: true; result: OvertimeResult } | { ok: false; error: OvertimeError } {
  const { basicSalary, dailyHours, regularHours, nightHours, restDayHours, method } = input;
  if (!Number.isFinite(basicSalary) || basicSalary <= 0) return { ok: false, error: "invalid-salary" };
  if (!Number.isFinite(dailyHours) || dailyHours <= 0 || dailyHours > 24) {
    return { ok: false, error: "invalid-daily-hours" };
  }
  if (![regularHours, nightHours, restDayHours].every(validHours)) return { ok: false, error: "invalid-hours" };
  const totalHours = regularHours + nightHours + restDayHours;
  if (totalHours === 0) return { ok: false, error: "no-hours" };

  const dailyRate = method === "365" ? (basicSalary * 12) / 365 : basicSalary / 30;
  const hourlyRate = dailyRate / dailyHours;
  const line = (hours: number, premium: number): OvertimeLine => {
    const rate = hourlyRate * (1 + premium);
    return { hours, rate: round2(rate), amount: round2(hours * rate) };
  };

  const regular = line(regularHours, OVERTIME_RATES.regular);
  const night = line(nightHours, OVERTIME_RATES.night);
  const restDay = line(restDayHours, OVERTIME_RATES.restDay);

  return {
    ok: true,
    result: {
      dailyRate: round2(dailyRate),
      hourlyRate: round2(hourlyRate),
      regular,
      night,
      restDay,
      totalHours,
      total: round2(regular.amount + night.amount + restDay.amount),
    },
  };
}

export const OVERTIME_ERROR_MESSAGES: Record<OvertimeError, string> = {
  "invalid-salary": "Enter your monthly basic salary in AED.",
  "invalid-daily-hours": "Normal working hours a day must be between 1 and 24.",
  "invalid-hours": "Overtime hours can't be negative.",
  "no-hours": "Enter the overtime hours you worked.",
};
