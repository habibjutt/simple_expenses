/**
 * Dubai maximum rent increase at renewal (Dubai Decree No. 43 of 2013).
 *
 * The cap depends on how far the current rent sits below the average rent for a similar
 * unit on the Dubai Land Department (RERA) rental index, now the Smart Rental Index:
 *
 *   gap <= 10% (or rent at/above average) -> 0%
 *   10% < gap <= 20%                      -> 5%
 *   20% < gap <= 30%                      -> 10%
 *   30% < gap <= 40%                      -> 15%
 *   gap > 40%                             -> 20%
 *
 * Boundaries follow the DLD calculator's table (exactly 10% below = no increase).
 * Increases need written notice at least 90 days before the contract ends
 * (Dubai Law No. 26 of 2007, as amended).
 *
 * Kept free of imports so it can be unit-tested with plain Node.
 */

/** Public URL of the full calculator page. */
export const RENT_INCREASE_CALCULATOR_PATH = "/calculators/dubai-rent-increase";

/** Official DLD rental index calculator, where users look up the average rent. */
export const DLD_RENTAL_INDEX_URL =
  "https://dubailand.gov.ae/en/eservices/rental-index-overview/rental-index/";

export const NOTICE_DAYS = 90;

export const RENT_INCREASE_BANDS = [
  { maxGap: 10, increase: 0, label: "10% or less below average" },
  { maxGap: 20, increase: 5, label: "Over 10% and up to 20% below average" },
  { maxGap: 30, increase: 10, label: "Over 20% and up to 30% below average" },
  { maxGap: 40, increase: 15, label: "Over 30% and up to 40% below average" },
  { maxGap: Infinity, increase: 20, label: "More than 40% below average" },
] as const;

export const CHEQUE_OPTIONS = [1, 2, 4, 6, 12] as const;

export type RentIncreaseInput = {
  /** Current annual rent in AED. */
  currentRent: number;
  /** Average annual rent for a similar unit, from the DLD rental index calculator. */
  averageRent: number;
  /** Contract end date, YYYY-MM-DD. Optional: used for the 90-day notice deadline. */
  contractEnd?: string;
};

export type RentIncreaseResult = {
  /** How far the current rent is below the average, in percent. Negative if above it. */
  gapPercent: number;
  bandIndex: number;
  maxIncreasePercent: number;
  maxIncreaseAmount: number;
  maxNewRent: number;
  /** Last day the landlord can give written notice of an increase, YYYY-MM-DD, if a contract end was given. */
  noticeDeadline: string | null;
  /** Each cheque at the maximum new rent. */
  cheques: { count: number; amount: number }[];
  /** Monthly amount to set aside to cover the maximum new rent. */
  monthlySetAside: number;
};

export type RentIncreaseError = "invalid-current" | "invalid-average" | "invalid-date";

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

export function calculateRentIncrease(
  input: RentIncreaseInput,
): { ok: true; result: RentIncreaseResult } | { ok: false; error: RentIncreaseError } {
  const { currentRent, averageRent, contractEnd } = input;

  if (!Number.isFinite(currentRent) || currentRent <= 0) return { ok: false, error: "invalid-current" };
  if (!Number.isFinite(averageRent) || averageRent <= 0) return { ok: false, error: "invalid-average" };

  let noticeDeadline: string | null = null;
  if (contractEnd) {
    const end = parseDate(contractEnd);
    if (!end) return { ok: false, error: "invalid-date" };
    noticeDeadline = new Date(end.getTime() - NOTICE_DAYS * DAY_MS).toISOString().slice(0, 10);
  }

  // Round the gap to 2 decimals so floating-point noise can't push a boundary case
  // (e.g. exactly 10.00%) into the next band.
  const gapPercent = round2(((averageRent - currentRent) / averageRent) * 100);
  const bandIndex = RENT_INCREASE_BANDS.findIndex((b) => gapPercent <= b.maxGap);
  const maxIncreasePercent = RENT_INCREASE_BANDS[bandIndex].increase;
  const maxIncreaseAmount = round2((currentRent * maxIncreasePercent) / 100);
  const maxNewRent = round2(currentRent + maxIncreaseAmount);

  return {
    ok: true,
    result: {
      gapPercent,
      bandIndex,
      maxIncreasePercent,
      maxIncreaseAmount,
      maxNewRent,
      noticeDeadline,
      cheques: CHEQUE_OPTIONS.map((count) => ({ count, amount: round2(maxNewRent / count) })),
      monthlySetAside: round2(maxNewRent / 12),
    },
  };
}

export const RENT_INCREASE_ERROR_MESSAGES: Record<RentIncreaseError, string> = {
  "invalid-current": "Enter your current annual rent in AED.",
  "invalid-average": "Enter the average annual rent for a similar unit from the DLD rental index.",
  "invalid-date": "Enter a valid contract end date.",
};
