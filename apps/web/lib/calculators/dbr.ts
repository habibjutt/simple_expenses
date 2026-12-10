/**
 * UAE debt burden ratio (DBR) and how much more you could borrow.
 *
 * Central Bank of the UAE, Regulation No. 29/2011, Article 7 (consolidated 24/06/2022):
 * - All loan and card repayments together must not exceed 50% of gross salary plus regular income.
 * - If a loan runs past retirement age, repayments must fall to 30% of income (or pension).
 * - Article 2: a personal loan can be at most 20 times salary or total income, over at most 48 months.
 *
 * Credit cards: the regulation counts card repayments but doesn't set a method. Many banks count a
 * share of the total card limit (often 5%) even if the balance is zero, so the share is an input.
 *
 * Kept free of imports so it can be unit-tested with plain Node.
 */

/** Public URL of the full calculator page. */
export const DBR_CALCULATOR_PATH = "/calculators/dbr-uae";

export const DBR_CAP_PERCENT = 50;
export const DBR_RETIREMENT_CAP_PERCENT = 30;
export const PERSONAL_LOAN_SALARY_MULTIPLE = 20;
export const PERSONAL_LOAN_MAX_MONTHS = 48;
export const DEFAULT_CARD_LIMIT_PERCENT = 5;

export type DbrInput = {
  /** Gross monthly salary in AED. */
  salary: number;
  /** Other regular monthly income in AED (rent received, etc.). */
  otherIncome: number;
  /** Monthly installments on existing loans (personal, car, home, other) in AED. */
  loanPayments: number;
  /** Total limit across all credit cards in AED. */
  cardLimits: number;
  /** Share of the card limit counted as a monthly payment, in percent. */
  cardLimitPercent: number;
  /** 50 normally; 30 if the loan runs past retirement. */
  capPercent: number;
  /** Yearly reducing rate in percent, for the "how much more could I borrow" estimate. */
  newLoanRatePercent: number;
  /** Term for that estimate, 1 to 48 months. */
  newLoanMonths: number;
};

export type DbrResult = {
  income: number;
  cardPayment: number;
  obligations: number;
  dbrPercent: number;
  capPercent: number;
  /** Monthly room left under the cap. Negative when over. */
  headroom: number;
  overCap: boolean;
  /** Largest loan the headroom could repay at the given rate and term. */
  maxByHeadroom: number;
  /** 20 × income. */
  maxBySalaryMultiple: number;
  /** The lower of the two, never below 0. */
  maxNewPersonalLoan: number;
};

export type DbrError = "invalid-income" | "invalid-amount" | "invalid-card-percent" | "invalid-rate" | "invalid-months";

const round2 = (n: number) => Math.round(n * 100) / 100;
const nonNegative = (n: number) => Number.isFinite(n) && n >= 0;

/** Loan amount a monthly payment can repay over `months` at a yearly reducing rate. */
function loanFromPayment(payment: number, yearlyPercent: number, months: number): number {
  const r = yearlyPercent / 100 / 12;
  if (r === 0) return payment * months;
  return (payment * (1 - Math.pow(1 + r, -months))) / r;
}

export function calculateDbr(input: DbrInput): { ok: true; result: DbrResult } | { ok: false; error: DbrError } {
  const { salary, otherIncome, loanPayments, cardLimits, cardLimitPercent, capPercent } = input;
  if (!Number.isFinite(salary) || salary <= 0) return { ok: false, error: "invalid-income" };
  if (![otherIncome, loanPayments, cardLimits].every(nonNegative)) return { ok: false, error: "invalid-amount" };
  if (!Number.isFinite(cardLimitPercent) || cardLimitPercent < 0 || cardLimitPercent > 100) {
    return { ok: false, error: "invalid-card-percent" };
  }
  if (!Number.isFinite(input.newLoanRatePercent) || input.newLoanRatePercent < 0 || input.newLoanRatePercent > 50) {
    return { ok: false, error: "invalid-rate" };
  }
  if (!Number.isInteger(input.newLoanMonths) || input.newLoanMonths < 1 || input.newLoanMonths > PERSONAL_LOAN_MAX_MONTHS) {
    return { ok: false, error: "invalid-months" };
  }

  const income = salary + otherIncome;
  const cardPayment = (cardLimits * cardLimitPercent) / 100;
  const obligations = loanPayments + cardPayment;
  const headroom = (income * capPercent) / 100 - obligations;
  const maxByHeadroom = headroom > 0 ? loanFromPayment(headroom, input.newLoanRatePercent, input.newLoanMonths) : 0;
  const maxBySalaryMultiple = income * PERSONAL_LOAN_SALARY_MULTIPLE;

  return {
    ok: true,
    result: {
      income: round2(income),
      cardPayment: round2(cardPayment),
      obligations: round2(obligations),
      dbrPercent: Math.round((obligations / income) * 1000) / 10,
      capPercent,
      headroom: round2(headroom),
      overCap: headroom < 0,
      maxByHeadroom: round2(maxByHeadroom),
      maxBySalaryMultiple: round2(maxBySalaryMultiple),
      maxNewPersonalLoan: round2(Math.max(0, Math.min(maxByHeadroom, maxBySalaryMultiple))),
    },
  };
}

export const DBR_ERROR_MESSAGES: Record<DbrError, string> = {
  "invalid-income": "Enter your gross monthly salary in AED.",
  "invalid-amount": "Amounts can't be negative. Leave a box empty if it doesn't apply.",
  "invalid-card-percent": "The share of your card limit must be between 0% and 100%.",
  "invalid-rate": "Enter an interest rate between 0% and 50%.",
  "invalid-months": `Personal loans can run for 1 to ${PERSONAL_LOAN_MAX_MONTHS} months.`,
};
