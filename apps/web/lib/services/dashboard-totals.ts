/**
 * Pure dashboard arithmetic, shared by GET /api/v1/dashboard and the web
 * dashboard. No database import, so a client component can use it.
 */

type Money = { currency: string };

export type DashboardTotals = {
  /** The currency every figure below is in: the user's preferred currency. */
  currency: string;
  bankBalance: number;
  creditAvailable: number;
  /** What the cards owe: limit minus available balance. */
  cardDebt: number;
  /** bankBalance - cardDebt */
  netWorth: number;
  /** Currencies of cards/accounts left out because they differ from `currency`. */
  excludedCurrencies: string[];
};

/**
 * Headline totals in the user's preferred currency. Cards and accounts in
 * another currency are left out, since adding amounts in different currencies
 * is meaningless; their currencies are listed so a screen can say so.
 */
export function dashboardTotals(
  data: {
    creditCards: (Money & { cardLimit: number; availableBalance: number })[];
    bankAccounts: (Money & { currentBalance: number })[];
  },
  currency: string,
): DashboardTotals {
  const excluded = new Set<string>();
  let bankBalance = 0;
  let creditAvailable = 0;
  let cardDebt = 0;

  for (const a of data.bankAccounts) {
    if (a.currency === currency) bankBalance += a.currentBalance;
    else excluded.add(a.currency);
  }
  for (const c of data.creditCards) {
    if (c.currency === currency) {
      creditAvailable += c.availableBalance;
      cardDebt += c.cardLimit - c.availableBalance;
    } else excluded.add(c.currency);
  }

  return {
    currency,
    bankBalance,
    creditAvailable,
    cardDebt,
    netWorth: bankBalance - cardDebt,
    excludedCurrencies: [...excluded].sort(),
  };
}

export type BillTotals = {
  /** The currency of billsDue and upcoming: the user's preferred currency. */
  currency: string;
  /** Unpaid bills due this month, in `currency`. */
  billsDue: number;
  /** Next bills of every card, in `currency`. */
  upcoming: number;
  /** Bills in other currencies, left out of the two figures above. */
  other: { currency: string; billsDue: number; upcoming: number }[];
};

/**
 * Bill totals in the user's preferred currency. A bill in another currency is
 * not added to them; it is listed per currency in `other` so a screen can show
 * it separately.
 */
export function billTotals(
  data: {
    creditCards: { id: string; currency: string }[];
    invoices: { cardId: string; totalAmount: number }[];
    nextBills: { cardId: string; totalAmount: number }[];
  },
  currency: string,
): BillTotals {
  const cardCurrency = new Map(data.creditCards.map((c) => [c.id, c.currency]));
  const result: BillTotals = { currency, billsDue: 0, upcoming: 0, other: [] };
  const others = new Map<string, { billsDue: number; upcoming: number }>();

  function add(cardId: string, field: "billsDue" | "upcoming", amount: number) {
    const cur = cardCurrency.get(cardId) ?? currency;
    if (cur === currency) {
      result[field] += amount;
      return;
    }
    const entry = others.get(cur) ?? { billsDue: 0, upcoming: 0 };
    entry[field] += amount;
    others.set(cur, entry);
  }

  for (const i of data.invoices) add(i.cardId, "billsDue", i.totalAmount);
  for (const b of data.nextBills) add(b.cardId, "upcoming", b.totalAmount);

  result.other = [...others]
    .map(([cur, v]) => ({ currency: cur, ...v }))
    .sort((a, b) => a.currency.localeCompare(b.currency));
  return result;
}
