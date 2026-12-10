/**
 * UAE unemployment insurance (Involuntary Loss of Employment, ILOE) premium and payout.
 *
 * Federal Decree-Law No. 13 of 2022 and Cabinet Resolution No. 97 of 2022, as summarised on the
 * UAE Government portal ("Insurance against job loss", updated 8 Dec 2025):
 * - First category: basic salary up to AED 16,000, premium up to AED 5 a month.
 * - Second category: basic salary over AED 16,000, premium up to AED 10 a month.
 * - Payout: 60% of the insured salary for up to 3 months, capped at AED 10,000 a month (first)
 *   or AED 20,000 a month (second).
 * - To claim: at least 12 continuous months subscribed, premiums paid, job loss not by resignation
 *   or disciplinary dismissal, claim within 30 days, and be in the UAE.
 * - Fines: AED 400 for not subscribing, AED 400 for not paying premiums.
 *
 * The portal says "less than" and "more than" AED 16,000; a basic of exactly 16,000 is treated as
 * the first category, as the scheme's own materials do.
 *
 * Kept free of imports so it can be unit-tested with plain Node.
 */

/** Public URL of the full calculator page. */
export const ILOE_CALCULATOR_PATH = "/calculators/iloe-uae";

export const ILOE_CATEGORY_THRESHOLD = 16_000;
export const ILOE_BENEFIT_RATE = 0.6;
export const ILOE_BENEFIT_MONTHS = 3;
export const ILOE_MIN_SUBSCRIPTION_MONTHS = 12;
export const ILOE_CLAIM_DAYS = 30;
export const ILOE_FINE = 400;

const CATEGORIES = {
  first: { premium: 5, cap: 10_000 },
  second: { premium: 10, cap: 20_000 },
} as const;

export type IloeCategory = keyof typeof CATEGORIES;

/** How the job ended (or would end). */
export type JobEndReason = "terminated" | "resigned" | "disciplinary";

export type IloeInput = {
  /** Monthly basic salary in AED. */
  basicSalary: number;
  /** Continuous months subscribed so far. */
  subscribedMonths: number;
  reason: JobEndReason;
};

export type IloeResult = {
  category: IloeCategory;
  monthlyPremium: number;
  yearlyPremium: number;
  /** 60% of basic, before the cap. */
  uncappedBenefit: number;
  monthlyCap: number;
  capApplied: boolean;
  monthlyBenefit: number;
  /** monthlyBenefit × 3. */
  totalBenefit: number;
  /** Months still to go before reaching 12. */
  monthsToEligibility: number;
  reasonQualifies: boolean;
  /** Both conditions this calculator can check are met. */
  eligible: boolean;
};

export type IloeError = "invalid-salary" | "invalid-months";

const round2 = (n: number) => Math.round(n * 100) / 100;

export function calculateIloe(input: IloeInput): { ok: true; result: IloeResult } | { ok: false; error: IloeError } {
  const { basicSalary, subscribedMonths, reason } = input;
  if (!Number.isFinite(basicSalary) || basicSalary <= 0) return { ok: false, error: "invalid-salary" };
  if (!Number.isInteger(subscribedMonths) || subscribedMonths < 0 || subscribedMonths > 600) {
    return { ok: false, error: "invalid-months" };
  }

  const category: IloeCategory = basicSalary <= ILOE_CATEGORY_THRESHOLD ? "first" : "second";
  const { premium, cap } = CATEGORIES[category];
  const uncapped = basicSalary * ILOE_BENEFIT_RATE;
  const monthlyBenefit = Math.min(uncapped, cap);
  const monthsToEligibility = Math.max(0, ILOE_MIN_SUBSCRIPTION_MONTHS - subscribedMonths);
  const reasonQualifies = reason === "terminated";

  return {
    ok: true,
    result: {
      category,
      monthlyPremium: premium,
      yearlyPremium: premium * 12,
      uncappedBenefit: round2(uncapped),
      monthlyCap: cap,
      capApplied: uncapped > cap,
      monthlyBenefit: round2(monthlyBenefit),
      totalBenefit: round2(monthlyBenefit * ILOE_BENEFIT_MONTHS),
      monthsToEligibility,
      reasonQualifies,
      eligible: reasonQualifies && monthsToEligibility === 0,
    },
  };
}

export const ILOE_ERROR_MESSAGES: Record<IloeError, string> = {
  "invalid-salary": "Enter your monthly basic salary in AED.",
  "invalid-months": "Enter the number of whole months you've been subscribed.",
};
