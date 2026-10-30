import { db } from "@/lib/db";

export type DashboardInvoice = {
  cardId: string;
  cardName: string;
  billStartDate: Date;
  billEndDate: Date;
  paymentDueDate: Date;
  totalAmount: number;
  invoice: { id: string; isPaid: boolean; paidAmount: number } | null;
};

export type DashboardNextBill = {
  cardId: string;
  nextBillStartDate: Date;
  nextBillEndDate: Date;
  nextPaymentDueDate: Date;
  totalAmount: number;
};

export type DashboardData = {
  creditCards: {
    id: string;
    name: string;
    billGenerationDate: number;
    paymentDate: number;
    cardLimit: number;
    availableBalance: number;
    currency: string;
    createdAt: Date;
    updatedAt: Date;
  }[];
  bankAccounts: {
    id: string;
    name: string;
    initialBalance: number;
    currentBalance: number;
    currency: string;
    createdAt: Date;
    updatedAt: Date;
  }[];
  invoices: DashboardInvoice[];
  nextBills: DashboardNextBill[];
  hasTransactions: boolean;
};

/**
 * Single consolidated dashboard data fetch, shared by the web dashboard
 * (server action) and GET /api/v1/dashboard (mobile). The billing-period rules
 * live here, so a change to them reaches both.
 *
 * Replaces the previous 5-action waterfall (getCreditCards, getBankAccounts,
 * getTransactions, getCurrentMonthInvoices, getNextBillAmounts) with a single
 * query that issues at most 6 DB queries regardless of how many cards
 * the user has, eliminating the N+1 problem.
 *
 * Query budget:
 *   1. credit_card + bank_account   (parallel)
 *   2. invoice findMany             (1 batch instead of N)
 *   3. transaction findMany         (1 batch instead of N+K)
 *   4. transaction findFirst        (cheap existence check, parallel with 3)
 */
export async function getDashboardData(userId: string): Promise<DashboardData> {
  // Bill dates are UTC-midnight calendar days, so "today" and every date
  // below is worked out in UTC, whatever time zone the server runs in.
  const today = new Date();
  const currentMonth = today.getUTCMonth();
  const currentYear = today.getUTCFullYear();
  const currentDay = today.getUTCDate();

  // ── 1. Cards + accounts in parallel ────────────────────────────────────
  const [creditCards, bankAccounts] = await Promise.all([
    db.credit_card.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    }),
    db.bank_account.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const cardIds = creditCards.map((c) => c.id);

  if (cardIds.length === 0) {
    // Fast-path: no cards — just check for any bank transactions
    const firstTxn = await db.transaction.findFirst({
      where: { bankAccount: { userId } },
      select: { id: true },
    });
    return {
      creditCards,
      bankAccounts,
      invoices: [],
      nextBills: [],
      hasTransactions: firstTxn !== null,
    };
  }

  // ── 2. Compute billing periods in pure JS (zero DB calls) ───────────────
  // Each card has its own billGenerationDate, so periods differ per card.
  type CardPeriod = {
    cardId: string;
    card: (typeof creditCards)[0];
    // billing period of the current month's invoice, and its payment date
    start: Date;
    end: Date;
    due: Date;
    // transaction window for the "next bill" (one billing cycle earlier)
    txnStart: Date; // = start - 1 month
  };

  const cardPeriods: CardPeriod[] = creditCards.map((card) => {
    const g = card.billGenerationDate;
    const p = card.paymentDate;

    let start: Date, end: Date, due: Date;

    if (currentDay >= g) {
      start = new Date(Date.UTC(currentYear, currentMonth, g));
      end = new Date(Date.UTC(currentYear, currentMonth + 1, g));
      due = new Date(Date.UTC(currentYear, currentMonth + 1, p));
    } else {
      start = new Date(Date.UTC(currentYear, currentMonth - 1, g));
      end = new Date(Date.UTC(currentYear, currentMonth, g));
      due = new Date(Date.UTC(currentYear, currentMonth, p));
    }

    const txnStart = new Date(start);
    txnStart.setUTCMonth(txnStart.getUTCMonth() - 1);

    return { cardId: card.id, card, start, end, due, txnStart };
  });

  // ── 3. Batch invoice fetch (1 query) ────────────────────────────────────
  // Build the union date range that covers all cards' billing periods
  // (include 1-month extension forward for "already-paid → show next period" case,
  //  and 2-day extension backward for timezone edge cases).
  const allTimestamps = cardPeriods.flatMap((p) => [
    p.start.getTime(),
    p.end.getTime(),
  ]);
  const rangeMin = new Date(Math.min(...allTimestamps) - 2 * 86_400_000); // -2 days
  const rangeMax = new Date(Math.max(...allTimestamps));
  rangeMax.setUTCMonth(rangeMax.getUTCMonth() + 1); // +1 month for next-period invoices

  const allInvoices = await db.invoice.findMany({
    where: {
      creditCardId: { in: cardIds },
      billStartDate: { gte: rangeMin },
      billEndDate: { lte: rangeMax },
    },
  });

  // Index invoices by cardId for O(1) lookup
  const invoicesByCard = new Map<string, (typeof allInvoices)[number][]>();
  for (const inv of allInvoices) {
    const list = invoicesByCard.get(inv.creditCardId) ?? [];
    list.push(inv);
    invoicesByCard.set(inv.creditCardId, list);
  }

  // Find an invoice matching a specific (cardId, start, end)
  function findInvoice(cardId: string, start: Date, end: Date) {
    return (
      (invoicesByCard.get(cardId) ?? []).find(
        (inv) =>
          inv.billStartDate.getTime() === start.getTime() &&
          inv.billEndDate.getTime() === end.getTime(),
      ) ?? null
    );
  }

  function getInvoiceForPeriod(p: CardPeriod) {
    return findInvoice(p.cardId, p.start, p.end);
  }

  // ── 4. Compute transaction date range (covers all cards, all scenarios) ──
  const txnTimestamps = cardPeriods.flatMap((p) => [
    p.txnStart.getTime(),
    p.start.getTime(),
    p.end.getTime(),
  ]);
  const txnRangeMin = new Date(Math.min(...txnTimestamps));
  const txnRangeMax = new Date(Math.max(...txnTimestamps));

  // ── 5. Transactions + existence check in parallel ───────────────────────
  const [allTransactions, firstTxn] = await Promise.all([
    db.transaction.findMany({
      where: {
        creditCardId: { in: cardIds },
        date: { gte: txnRangeMin, lte: txnRangeMax },
        OR: [{ installmentNumber: null }, { installmentNumber: { gt: 0 } }],
      },
      select: { creditCardId: true, amount: true, date: true },
    }),
    db.transaction.findFirst({
      where: { OR: [{ creditCard: { userId } }, { bankAccount: { userId } }] },
      select: { id: true },
    }),
  ]);

  const hasTransactions = firstTxn !== null;

  // Group transactions by cardId for fast per-card sum
  const txnsByCard = new Map<string, { amount: number; date: Date }[]>();
  for (const txn of allTransactions) {
    if (!txn.creditCardId) continue;
    const list = txnsByCard.get(txn.creditCardId) ?? [];
    list.push({ amount: txn.amount, date: txn.date });
    txnsByCard.set(txn.creditCardId, list);
  }

  function sumTransactions(cardId: string, from: Date, to: Date) {
    return (txnsByCard.get(cardId) ?? [])
      .filter((t) => t.date >= from && t.date < to)
      .reduce((s, t) => s + t.amount, 0);
  }

  // ── 6. Build invoices (current month dues) ──────────────────────────────
  const invoices: DashboardInvoice[] = [];
  for (const period of cardPeriods) {
    const { cardId, card, start, end, due } = period;
    const existing = getInvoiceForPeriod(period);

    if (existing?.isPaid) continue;

    const totalAmount = existing
      ? existing.totalAmount
      : sumTransactions(cardId, start, end);

    if (totalAmount > 0 && end.getUTCMonth() === currentMonth) {
      invoices.push({
        cardId,
        cardName: card.name,
        billStartDate: start,
        billEndDate: end,
        paymentDueDate: due,
        totalAmount,
        invoice: existing
          ? {
              id: existing.id,
              isPaid: existing.isPaid,
              paidAmount: existing.paidAmount,
            }
          : null,
      });
    }
  }

  // ── 7. Build next bill amounts ───────────────────────────────────────────
  const nextBills: DashboardNextBill[] = [];
  for (const period of cardPeriods) {
    const { cardId, card, start, end, due, txnStart } = period;
    const existing = getInvoiceForPeriod(period);

    let nextBillStart: Date, nextBillEnd: Date, nextBillDue: Date;
    let txnFrom: Date, txnTo: Date;

    if (existing?.isPaid) {
      // Current period is paid → shift the "upcoming" view to the next period
      nextBillStart = new Date(
        Date.UTC(
          end.getUTCFullYear(),
          end.getUTCMonth(),
          card.billGenerationDate,
        ),
      );
      nextBillEnd = new Date(
        Date.UTC(
          nextBillStart.getUTCFullYear(),
          nextBillStart.getUTCMonth() + 1,
          card.billGenerationDate,
        ),
      );
      nextBillDue = new Date(
        Date.UTC(
          nextBillEnd.getUTCFullYear(),
          nextBillEnd.getUTCMonth(),
          card.paymentDate,
        ),
      );
      txnFrom = start;
      txnTo = end;
    } else {
      nextBillStart = start;
      nextBillEnd = end;
      nextBillDue = due;
      txnFrom = txnStart;
      txnTo = start;
    }

    const totalAmount = sumTransactions(cardId, txnFrom, txnTo);

    nextBills.push({
      cardId,
      nextBillStartDate: nextBillStart,
      nextBillEndDate: nextBillEnd,
      nextPaymentDueDate: nextBillDue,
      totalAmount,
    });
  }

  return { creditCards, bankAccounts, invoices, nextBills, hasTransactions };
}

// The pure totals live in dashboard-totals.ts (no database import), so the web
// dashboard, a client component, can use them too.
export { dashboardTotals, billTotals } from "@/lib/services/dashboard-totals";
export type {
  DashboardTotals,
  BillTotals,
} from "@/lib/services/dashboard-totals";
