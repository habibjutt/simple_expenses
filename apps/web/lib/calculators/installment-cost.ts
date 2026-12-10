/**
 * True cost of splitting a purchase in the UAE: BNPL apps (Tabby, Tamara) and bank 0% installment plans.
 *
 * The plans charge no interest, but they can still cost money:
 * - a fee (a BNPL service fee on longer plans, or a bank processing fee, which includes VAT), and
 * - card rewards you lose. Banks often forfeit cashback on the converted amount, while paying each
 *   BNPL installment with a cashback card still earns it.
 *
 * Cost is measured against paying the full price today with the same card, so
 * extra cost = fee + rewards lost. The "like borrowing at" rate is the yearly rate (monthly rate × 12)
 * that makes the payments worth what you effectively borrowed, assuming monthly payments.
 *
 * Kept free of imports so it can be unit-tested with plain Node.
 */

/** Public URL of the full calculator page. */
export const INSTALLMENT_COST_CALCULATOR_PATH = "/calculators/installment-cost-uae";

/** Slug of the blog post the compact widget is embedded in. */
export const INSTALLMENT_POST_PATH = "/blog/tabby-vs-tamara-vs-bank-installments";

export const MAX_PAYMENTS = 48;

export type PlanInput = {
  /** Purchase price in AED. */
  price: number;
  /** Number of equal payments. */
  payments: number;
  /** Total fees in AED (service or processing fee, VAT included). */
  fee: number;
  /** true for BNPL apps: the first payment is taken at checkout. false for bank plans: first on the next statement. */
  firstPaymentAtCheckout: boolean;
  /** Card cashback or rewards rate, in percent (1 = 1%). */
  cashbackPercent: number;
  /** true if the plan cancels the rewards you'd earn paying by card (common on bank 0% plans). */
  loseRewards: boolean;
};

export type PlanResult = {
  /** Each payment, rounded to fils. */
  installment: number;
  payments: number;
  fee: number;
  /** Rewards you'd earn paying in full by card that this plan loses. */
  rewardsLost: number;
  /** fee + rewardsLost: what the plan costs over paying in full today. */
  extraCost: number;
  /** Price + fee. */
  totalPaid: number;
  /** extraCost as a share of price, in percent. */
  costPercent: number;
  /** Yearly rate (monthly × 12) in percent, or null when there's no cost or nothing is borrowed. */
  aprPercent: number | null;
};

export type InstallmentError = "invalid-price" | "invalid-payments" | "invalid-fee" | "invalid-cashback";

const round2 = (n: number) => Math.round(n * 100) / 100;
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Present value of `count` payments of `amount` at monthly rate r, the first one month from now. */
function presentValue(amount: number, count: number, r: number): number {
  if (r === 0) return amount * count;
  return (amount * (1 - Math.pow(1 + r, -count))) / r;
}

/** Monthly rate r where presentValue(amount, count, r) = borrowed. Bisection; PV falls as r rises. */
function solveMonthlyRate(amount: number, count: number, borrowed: number): number | null {
  if (count <= 0 || borrowed <= 0) return null;
  if (presentValue(amount, count, 0) <= borrowed) return 0;
  let lo = 0;
  let hi = 1; // 100% a month: far above any real plan
  if (presentValue(amount, count, hi) > borrowed) return null;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (presentValue(amount, count, mid) > borrowed) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export function calculatePlanCost(
  input: PlanInput,
): { ok: true; result: PlanResult } | { ok: false; error: InstallmentError } {
  const { price, payments, fee, firstPaymentAtCheckout, cashbackPercent, loseRewards } = input;
  if (!Number.isFinite(price) || price <= 0) return { ok: false, error: "invalid-price" };
  if (!Number.isInteger(payments) || payments < 1 || payments > MAX_PAYMENTS) {
    return { ok: false, error: "invalid-payments" };
  }
  if (!Number.isFinite(fee) || fee < 0) return { ok: false, error: "invalid-fee" };
  if (!Number.isFinite(cashbackPercent) || cashbackPercent < 0 || cashbackPercent > 20) {
    return { ok: false, error: "invalid-cashback" };
  }

  const installment = price / payments;
  const rewardsLost = loseRewards ? (price * cashbackPercent) / 100 : 0;
  const extraCost = fee + rewardsLost;

  // What you effectively borrow: the price, less the extra cost paid up front and any first payment at checkout.
  const future = firstPaymentAtCheckout ? payments - 1 : payments;
  const borrowed = price - extraCost - (firstPaymentAtCheckout ? installment : 0);
  const monthly = extraCost > 0 ? solveMonthlyRate(installment, future, borrowed) : null;

  return {
    ok: true,
    result: {
      installment: round2(installment),
      payments,
      fee: round2(fee),
      rewardsLost: round2(rewardsLost),
      extraCost: round2(extraCost),
      totalPaid: round2(price + fee),
      costPercent: round1((extraCost / price) * 100),
      aprPercent: monthly === null ? null : round1(monthly * 12 * 100),
    },
  };
}

export const INSTALLMENT_ERROR_MESSAGES: Record<InstallmentError, string> = {
  "invalid-price": "Enter the price in AED.",
  "invalid-payments": `Payments must be a whole number from 1 to ${MAX_PAYMENTS}.`,
  "invalid-fee": "Fees can't be negative. Leave the box empty if there's no fee.",
  "invalid-cashback": "Enter your card's cashback as a percentage between 0 and 20.",
};
