/**
 * UAE loan EMI (monthly installment) for personal and car loans.
 *
 * Central Bank of the UAE, Regulation No. 29/2011 (consolidated 24/06/2022):
 * - Interest must be charged on the reducing balance, and any bank advertising a "flat" rate must
 *   show the equivalent effective (reducing) rate beside it (Article 6).
 * - Personal loans: at most 20 times salary or total income, repaid over at most 48 months (Article 2).
 * - Car loans: at most 80% of the car's value, repaid over at most 60 months (Article 3).
 * - Early settlement fee: at most 1% of the outstanding amount, capped at AED 10,000 for personal loans.
 *
 * Kept free of imports so it can be unit-tested with plain Node.
 */

/** Public URL of the full calculator page. */
export const LOAN_EMI_CALCULATOR_PATH = "/calculators/loan-emi-uae";

export const PERSONAL_LOAN_MAX_MONTHS = 48;
export const CAR_LOAN_MAX_MONTHS = 60;
export const CAR_LOAN_MAX_LTV = 0.8;
export const MAX_MONTHS = 300;

export type RateType = "reducing" | "flat";

export type LoanInput = {
  /** Amount borrowed in AED. */
  amount: number;
  /** Yearly rate in percent. */
  ratePercent: number;
  rateType: RateType;
  months: number;
};

export type YearRow = {
  year: number;
  principal: number;
  interest: number;
  /** Balance left at the end of the year. */
  balance: number;
};

export type LoanResult = {
  emi: number;
  totalInterest: number;
  totalPaid: number;
  /** Reducing-balance yearly rate in percent: the rate the bank must also show. */
  reducingRatePercent: number;
  /** Flat yearly rate in percent: total interest ÷ amount ÷ years. */
  flatRatePercent: number;
  schedule: YearRow[];
};

export type LoanError = "invalid-amount" | "invalid-rate" | "invalid-months";

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Monthly payment on a reducing-balance loan. */
export function reducingEmi(amount: number, yearlyPercent: number, months: number): number {
  const r = yearlyPercent / 100 / 12;
  if (r === 0) return amount / months;
  const f = Math.pow(1 + r, months);
  return (amount * r * f) / (f - 1);
}

/** Monthly payment when interest is quoted flat: amount × rate × years, spread evenly. */
export function flatEmi(amount: number, flatPercent: number, months: number): number {
  return (amount + (amount * flatPercent * months) / 1200) / months;
}

/** Reducing-balance yearly rate (percent) whose EMI equals `emi`. Bisection; EMI rises with the rate. */
export function reducingRateFor(amount: number, emi: number, months: number): number {
  if (emi * months <= amount) return 0;
  let lo = 0;
  let hi = 1000;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (reducingEmi(amount, mid, months) < emi) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export function calculateLoan(
  input: LoanInput,
): { ok: true; result: LoanResult } | { ok: false; error: LoanError } {
  const { amount, ratePercent, rateType, months } = input;
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, error: "invalid-amount" };
  if (!Number.isFinite(ratePercent) || ratePercent < 0 || ratePercent > 50) {
    return { ok: false, error: "invalid-rate" };
  }
  if (!Number.isInteger(months) || months < 1 || months > MAX_MONTHS) return { ok: false, error: "invalid-months" };

  const emi = rateType === "flat" ? flatEmi(amount, ratePercent, months) : reducingEmi(amount, ratePercent, months);
  const reducing = rateType === "flat" ? reducingRateFor(amount, emi, months) : ratePercent;
  const totalPaid = emi * months;
  const totalInterest = totalPaid - amount;

  // Year-by-year split on the reducing balance (how the Central Bank requires interest to be charged).
  const r = reducing / 100 / 12;
  const schedule: YearRow[] = [];
  let balance = amount;
  let principal = 0;
  let interest = 0;
  for (let m = 1; m <= months; m++) {
    const i = balance * r;
    const p = m === months ? balance : emi - i;
    interest += i;
    principal += p;
    balance -= p;
    if (m % 12 === 0 || m === months) {
      schedule.push({
        year: Math.ceil(m / 12),
        principal: round2(principal),
        interest: round2(interest),
        balance: round2(Math.max(0, balance)),
      });
      principal = 0;
      interest = 0;
    }
  }

  return {
    ok: true,
    result: {
      emi: round2(emi),
      totalInterest: round2(totalInterest),
      totalPaid: round2(totalPaid),
      reducingRatePercent: Math.round(reducing * 100) / 100,
      flatRatePercent: Math.round(((totalInterest / amount / (months / 12)) * 100) * 100) / 100,
      schedule,
    },
  };
}

export const LOAN_ERROR_MESSAGES: Record<LoanError, string> = {
  "invalid-amount": "Enter the loan amount in AED.",
  "invalid-rate": "Enter an interest rate between 0% and 50%.",
  "invalid-months": `Enter a term from 1 to ${MAX_MONTHS} months.`,
};
