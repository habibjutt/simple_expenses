import { db } from "@/lib/db";
import { getCurrentBills } from "@/lib/services/invoices";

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
 *   2. the bills (invoices.ts: 1 invoice + 1 transaction query for all cards)
 *      and a cheap transaction existence check, in parallel
 */
export async function getDashboardData(userId: string): Promise<DashboardData> {
  // Bill dates are UTC-midnight calendar days, so "today" and every date
  // below is worked out in UTC, whatever time zone the server runs in.
  const now = new Date();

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

  // ── 2. Bills ─────────────────────────────────────────────────────────────
  // One rule for every screen (lib/services/invoices.ts): a card's bill is
  // its purchases of the previous window, in UTC.
  const [currentBills, firstTxn] = await Promise.all([
    getCurrentBills(userId, now),
    db.transaction.findFirst({
      where: { OR: [{ creditCard: { userId } }, { bankAccount: { userId } }] },
      select: { id: true },
    }),
  ]);
  const hasTransactions = firstTxn !== null;

  // Bills still owing that fall due this month, or already did
  const endOfMonth = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1),
  );
  const invoices: DashboardInvoice[] = [];
  const nextBills: DashboardNextBill[] = [];
  for (const { card, current, open } of currentBills) {
    if (
      !current.isPaid &&
      current.remainingAmount > 0 &&
      current.paymentDueDate < endOfMonth
    ) {
      invoices.push({
        cardId: card.id,
        cardName: card.name,
        billStartDate: current.billStartDate,
        billEndDate: current.billEndDate,
        paymentDueDate: current.paymentDueDate,
        // what is still owed, as the Pay button asks for
        totalAmount: current.remainingAmount,
        invoice: current.id
          ? {
              id: current.id,
              isPaid: current.isPaid,
              paidAmount: current.paidAmount,
            }
          : null,
      });
    }
    nextBills.push({
      cardId: card.id,
      nextBillStartDate: open.billStartDate,
      nextBillEndDate: open.billEndDate,
      nextPaymentDueDate: open.paymentDueDate,
      totalAmount: open.remainingAmount,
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
