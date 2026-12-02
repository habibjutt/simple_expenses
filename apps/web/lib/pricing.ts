/**
 * Public AED list prices, in one place. Limits live in lib/plans.ts and the
 * Stripe price IDs in lib/stripe-config.ts; keep these in step with Stripe.
 * Homepage, /pricing and structured data read from here.
 */
export const PRICES = {
  pro: { monthly: "9.99", yearly: "99" },
  premium: { monthly: "29", yearly: "299" },
} as const;

export const TRIAL_COPY = "New accounts get 14 days of Premium free. No card needed.";

type PaidPlan = keyof typeof PRICES;

const money = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));

/** "AED 9.99" style label for a plan and period. */
export function priceLabel(plan: PaidPlan, period: "monthly" | "yearly"): string {
  return `AED ${PRICES[plan][period]}`;
}

/** Yearly price per month, e.g. "AED 8.25/mo". */
export function yearlyPerMonthLabel(plan: PaidPlan): string {
  return `AED ${(Number(PRICES[plan].yearly) / 12).toFixed(2)}/mo`;
}

/** What twelve monthly payments cost, e.g. "119.88". */
export function twelveMonthsCost(plan: PaidPlan): string {
  return money(Number((Number(PRICES[plan].monthly) * 12).toFixed(2)));
}

/** Saving of paying yearly instead of monthly, e.g. "20.88". */
export function yearlySaving(plan: PaidPlan): string {
  return money(Number((Number(PRICES[plan].monthly) * 12 - Number(PRICES[plan].yearly)).toFixed(2)));
}
