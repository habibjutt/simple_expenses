/**
 * UAE VAT: add 5% to a price, or work out the VAT inside a price that already includes it.
 *
 * The standard rate is 5%, in force since 1 January 2018 (UAE Government portal, Federal Tax Authority).
 * Some supplies are zero-rated or exempt; this calculator only applies the standard rate.
 *
 * Kept free of imports so it can be unit-tested with plain Node.
 */

/** Public URL of the full calculator page. */
export const VAT_CALCULATOR_PATH = "/calculators/vat-uae";

export const UAE_VAT_PERCENT = 5;

export type VatMode = "add" | "remove";

export type VatResult = {
  /** Amount before VAT. */
  net: number;
  vat: number;
  /** Amount including VAT. */
  gross: number;
};

export type VatError = "invalid-amount";

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * "add": `amount` is before VAT. "remove": `amount` already includes VAT.
 * VAT is rounded to fils and the other figure derived from it, so net + vat always equals gross.
 */
export function calculateVat(
  amount: number,
  mode: VatMode,
  ratePercent: number = UAE_VAT_PERCENT,
): { ok: true; result: VatResult } | { ok: false; error: VatError } {
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, error: "invalid-amount" };
  const rate = ratePercent / 100;
  if (mode === "add") {
    const net = round2(amount);
    const vat = round2(net * rate);
    return { ok: true, result: { net, vat, gross: round2(net + vat) } };
  }
  const gross = round2(amount);
  const vat = round2((gross * rate) / (1 + rate));
  return { ok: true, result: { net: round2(gross - vat), vat, gross } };
}

export const VAT_ERROR_MESSAGES: Record<VatError, string> = {
  "invalid-amount": "Enter an amount in AED.",
};
