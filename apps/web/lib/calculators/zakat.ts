/**
 * Zakat on wealth (zakat al-mal) at 2.5%, following UAE Awqaf's published thresholds:
 *
 * - Nisab: the value of 85 g of pure gold (Awqaf's basis for cash and trading assets),
 *   or 595 g of silver for those who follow the silver standard.
 * - Zakat is due on net zakatable wealth at or above the nisab, once a full lunar year (hawl)
 *   has passed. The hawl is the user's to confirm; it is not calculated here.
 * - Gold is valued by its pure content: grams x karat / 24 x the 24K price per gram.
 * - Debts due now are deducted before checking the nisab.
 *
 * Scholars differ on details (silver vs gold nisab for cash, worn jewellery, which debts count),
 * so the calculator lets the user choose and the page says so.
 *
 * Kept free of imports so it can be unit-tested with plain Node.
 */

/** Public URL of the full calculator page. */
export const ZAKAT_CALCULATOR_PATH = "/calculators/zakat-uae";

export const ZAKAT_RATE = 0.025;
export const GOLD_NISAB_GRAMS = 85;
export const SILVER_NISAB_GRAMS = 595;
export const GOLD_KARATS = [24, 22, 21, 18] as const;

export type GoldKarat = (typeof GOLD_KARATS)[number];
export type NisabBasis = "gold" | "silver";

export type ZakatInput = {
  nisabBasis: NisabBasis;
  /** Price of 1 g of 24K gold in AED. Needed for the gold nisab or any gold held. */
  goldPricePerGram: number;
  /** Price of 1 g of pure silver in AED. Needed for the silver nisab or any silver held. */
  silverPricePerGram: number;
  /** Cash at home and in bank accounts. */
  cash: number;
  /** Grams of gold held, by karat. */
  goldGrams: Partial<Record<GoldKarat, number>>;
  silverGrams: number;
  /** Market value of shares, funds and similar investments counted for zakat. */
  investments: number;
  /** Value of goods held for sale. */
  tradeGoods: number;
  /** Money owed to you that you expect to get back. */
  receivables: number;
  /** Debts and bills due now. */
  debts: number;
};

export type ZakatResult = {
  pureGoldGrams: number;
  goldValue: number;
  silverValue: number;
  totalAssets: number;
  debts: number;
  /** Assets minus debts, never below 0. */
  netWealth: number;
  nisabValue: number;
  dueAboveNisab: boolean;
  zakat: number;
};

export type ZakatError = "invalid-gold-price" | "invalid-silver-price" | "invalid-amount" | "nothing-entered";

const round2 = (n: number) => Math.round(n * 100) / 100;
const validAmount = (n: number) => Number.isFinite(n) && n >= 0;

export function calculateZakat(
  input: ZakatInput,
): { ok: true; result: ZakatResult } | { ok: false; error: ZakatError } {
  const { nisabBasis, goldPricePerGram, silverPricePerGram, cash, silverGrams, investments, tradeGoods, receivables, debts } =
    input;
  const goldEntries = GOLD_KARATS.map((k) => [k, input.goldGrams[k] ?? 0] as const);

  const amounts = [cash, silverGrams, investments, tradeGoods, receivables, debts, ...goldEntries.map(([, g]) => g)];
  if (!amounts.every(validAmount)) return { ok: false, error: "invalid-amount" };

  const pureGoldGrams = goldEntries.reduce((sum, [karat, grams]) => sum + (grams * karat) / 24, 0);
  const needsGoldPrice = nisabBasis === "gold" || pureGoldGrams > 0;
  const needsSilverPrice = nisabBasis === "silver" || silverGrams > 0;
  if (needsGoldPrice && !(Number.isFinite(goldPricePerGram) && goldPricePerGram > 0)) {
    return { ok: false, error: "invalid-gold-price" };
  }
  if (needsSilverPrice && !(Number.isFinite(silverPricePerGram) && silverPricePerGram > 0)) {
    return { ok: false, error: "invalid-silver-price" };
  }

  const goldValue = pureGoldGrams > 0 ? pureGoldGrams * goldPricePerGram : 0;
  const silverValue = silverGrams > 0 ? silverGrams * silverPricePerGram : 0;
  const totalAssets = cash + goldValue + silverValue + investments + tradeGoods + receivables;
  if (totalAssets === 0) return { ok: false, error: "nothing-entered" };

  const netWealth = Math.max(0, totalAssets - debts);
  const nisabValue =
    nisabBasis === "silver" ? SILVER_NISAB_GRAMS * silverPricePerGram : GOLD_NISAB_GRAMS * goldPricePerGram;
  const dueAboveNisab = netWealth >= nisabValue;

  return {
    ok: true,
    result: {
      pureGoldGrams: round2(pureGoldGrams),
      goldValue: round2(goldValue),
      silverValue: round2(silverValue),
      totalAssets: round2(totalAssets),
      debts: round2(debts),
      netWealth: round2(netWealth),
      nisabValue: round2(nisabValue),
      dueAboveNisab,
      zakat: dueAboveNisab ? round2(netWealth * ZAKAT_RATE) : 0,
    },
  };
}

export const ZAKAT_ERROR_MESSAGES: Record<ZakatError, string> = {
  "invalid-gold-price": "Enter today's price for 1 gram of 24K gold in AED.",
  "invalid-silver-price": "Enter today's price for 1 gram of silver in AED.",
  "invalid-amount": "Amounts can't be negative.",
  "nothing-entered": "Enter at least one asset: cash, gold, silver, investments or money owed to you.",
};
