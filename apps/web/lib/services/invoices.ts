/**
 * lib/services/invoices.ts
 *
 * Credit card bills ("invoices"): which period a bill covers, how much it is,
 * paying it, and undoing a payment. The server actions (credit-card-action,
 * invoice-action, notification-action), the dashboard, the bill notifications
 * and the v1 routes (app/api/v1/invoices) all call these, so a card shows the
 * same bill everywhere. Failures are thrown as the ServiceErrors in ./errors.
 *
 * The billing rule (decision D1)
 *   A card has a bill generation day g and a payment day p. A billing period
 *   [start, end) runs from one g to the next, and its due date is p in the
 *   month the period ends. The bill of a period is the card's purchases of the
 *   PREVIOUS window, (start - 1 month, start], dated from the day after the
 *   last statement up to and including the cut-off day (start) itself. Parent
 *   rows of an installment plan are left out; the installments are counted.
 *
 * Dates: every date is a UTC-midnight calendar day and all date math is in UTC
 * (Date.UTC / getUTC*). "Today" is the server's current UTC day.
 *
 * Money: a payment moves `amount` from a bank account to the card inside the
 * user's plan lock (withUserPlanLock). It adds a row to the account's history
 * (decision D7): "Bill payment: <card>", category and type "Transfer" /
 * "transfer", linked to the invoice by transaction.paidInvoiceId. Reports
 * leave out category "Transfer", so the payment is not counted as an expense
 * (the card purchases already were). Unpaying or deleting the invoice removes
 * the rows and refunds each account exactly what it paid; deleting such a row
 * on its own is refused (see deleteTransaction).
 */

import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { withUserPlanLock } from "@/lib/plan-guards";
import { NotFoundError, ValidationError } from "./errors";
import {
  getBillingPeriod,
  getBillingPeriodByEnd,
  getBillingPeriodForMonth,
  shiftBillingPeriod,
  utcToday,
  type BillingPeriod,
} from "./billing-periods";
import { asRecord, parseAmount, TRANSFER_CATEGORY } from "./transactions";

type Client = Pick<
  typeof db,
  "invoice" | "transaction" | "credit_card" | "bank_account"
>;

type CardDates = Pick<CardRow, "billGenerationDate" | "paymentDate">;

type CardRow = {
  id: string;
  name: string;
  currency: string;
  billGenerationDate: number;
  paymentDate: number;
};

type InvoiceRow = Prisma.invoiceGetPayload<object>;

const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d));

/** Money is kept to the cent so sums don't leave float noise behind. */
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Amounts closer than this are the same amount. */
const CENT = 0.005;

// ─── Billing periods ──────────────────────────────────────────────────────────
// The pure date rules live in ./billing-periods (importable without a database).

export {
  getBillingPeriod,
  getBillingPeriodByEnd,
  getBillingPeriodForMonth,
  shiftBillingPeriod,
  utcToday,
  type BillingPeriod,
} from "./billing-periods";

/** The day one calendar month before `d`, clamped to that month's length. */
function monthBefore(d: Date): Date {
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() - 1;
  const last = utc(y, m + 1, 0).getUTCDate();
  return utc(y, m, Math.min(d.getUTCDate(), last));
}

/**
 * The period of a stored invoice: the card's current rule if it still matches
 * (the card's bill day may have been edited since), else read off its dates.
 */
function periodOfStored(card: CardDates, inv: InvoiceRow): BillingPeriod {
  const p = getBillingPeriodByEnd(card, inv.billEndDate);
  if (p && p.billStartDate.getTime() === inv.billStartDate.getTime()) {
    return { ...p, paymentDueDate: inv.paymentDueDate };
  }
  return {
    billStartDate: inv.billStartDate,
    billEndDate: inv.billEndDate,
    paymentDueDate: inv.paymentDueDate,
    windowStart: monthBefore(inv.billStartDate),
    windowEnd: inv.billStartDate,
    year: inv.billStartDate.getUTCFullYear(),
    month: inv.billStartDate.getUTCMonth(),
  };
}

// ─── Bills ────────────────────────────────────────────────────────────────────

/** A bill: a billing period of a card, with its stored invoice if it has one. */
export type Bill = {
  /** The stored invoice's id; null while nothing has been paid on the bill. */
  id: string | null;
  creditCardId: string;
  creditCard: {
    id: string;
    name: string;
    currency: string;
    billGenerationDate: number;
    paymentDate: number;
  };
  billStartDate: Date;
  billEndDate: Date;
  paymentDueDate: Date;
  /** The card's purchases of the bill's window (frozen once fully paid). */
  totalAmount: number;
  /** Unpaid balance carried over from the previous bill. */
  previousBalanceOwed: number;
  /** Credit carried over from an overpayment of the previous bill. */
  creditFromPreviousMonth: number;
  paidAmount: number;
  /** What is still owed: total + carried balance - credit - paid (0 once paid). */
  remainingAmount: number;
  isPaid: boolean;
  paidAt: Date | null;
  paidFromBankAccountId: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

/** What has been paid on an invoice (older invoices may not record paidAmount). */
function amountPaidOn(inv: InvoiceRow): number {
  if (inv.paidAmount > 0) return inv.paidAmount;
  return inv.isPaid && inv.paidFromBankAccountId ? inv.totalAmount : 0;
}

const key = (cardId: string, start: Date, end: Date) =>
  `${cardId}|${start.getTime()}|${end.getTime()}`;

/** The installment parents (installmentNumber 0) are the plan, not a purchase. */
const BILLABLE = {
  OR: [{ installmentNumber: null }, { installmentNumber: { gt: 0 } }],
} satisfies Prisma.transactionWhereInput;

type Purchase = { amount: number; date: Date };

/**
 * The bill of one period, worked out from the card's whole history (nothing
 * about the carried balance is stored; it is always read off live data).
 *
 * The model: the card's debt is its purchases, oldest bill first, less the
 * pool of everything ever paid on its invoices. So for the bill of period k
 *   cumBefore  = purchases of every earlier bill
 *   remaining  = max(0, cumBefore + total(k) - allPaid)
 *   previousBalanceOwed = max(0, cumBefore - paid on the other invoices)
 * Every figure is live (a bill's total is never frozen), so a purchase changed
 * after payment moves the bills like it moves the card's balance; an excess
 * of payments over purchases is credit and every bill's remaining is 0.
 * A payment on a later bill therefore settles the older debt first, an older
 * bill nobody ever paid is still owed (it is carried into the next bill), and
 * however bills are paid, unpaid or deleted the total paid can never pass the
 * total purchased.
 */
function ledgerBill(
  card: CardRow,
  period: BillingPeriod,
  purchases: Purchase[],
  invoices: InvoiceRow[],
): Bill {
  const sumIn = (after: Date, upTo: Date) =>
    purchases.reduce(
      (sum, t) => (t.date > after && t.date <= upTo ? sum + t.amount : sum),
      0,
    );
  const stored = invoices.find(
    (i) =>
      i.billStartDate.getTime() === period.billStartDate.getTime() &&
      i.billEndDate.getTime() === period.billEndDate.getTime(),
  );

  // Always live: nothing frozen, so a purchase added, edited or deleted after
  // a bill was paid changes the bill the way it changes the card's balance
  const totalAmount = round2(sumIn(period.windowStart, period.windowEnd));
  const cumBefore = round2(
    purchases.reduce(
      (sum, t) => (t.date <= period.windowStart ? sum + t.amount : sum),
      0,
    ),
  );
  const paidAll = invoices.reduce((sum, i) => sum + amountPaidOn(i), 0);

  const remainingAmount = round2(
    Math.max(0, cumBefore + totalAmount - paidAll),
  );
  const paidAmount = stored ? amountPaidOn(stored) : 0;
  // What earlier bills still owe before this bill's own payments (payments on
  // later bills settle the oldest debt first and count here), so that
  // total + previousBalanceOwed - credit - paidAmount == remainingAmount
  // whenever something is owed.
  const others = paidAll - paidAmount;
  const previousBalanceOwed = round2(Math.max(0, cumBefore - others));
  const creditFromPreviousMonth = round2(Math.max(0, others - cumBefore));
  const isPaid =
    remainingAmount <= CENT &&
    (totalAmount > CENT || previousBalanceOwed > CENT || paidAmount > CENT);

  return {
    id: stored?.id ?? null,
    creditCardId: card.id,
    creditCard: {
      id: card.id,
      name: card.name,
      currency: card.currency,
      billGenerationDate: card.billGenerationDate,
      paymentDate: card.paymentDate,
    },
    billStartDate: period.billStartDate,
    billEndDate: period.billEndDate,
    paymentDueDate: stored?.paymentDueDate ?? period.paymentDueDate,
    totalAmount,
    previousBalanceOwed,
    creditFromPreviousMonth,
    paidAmount,
    remainingAmount: isPaid ? 0 : remainingAmount,
    isPaid,
    paidAt: isPaid ? (stored?.paidAt ?? null) : null,
    paidFromBankAccountId: stored?.paidFromBankAccountId ?? null,
    createdAt: stored?.createdAt ?? null,
    updatedAt: stored?.updatedAt ?? null,
  };
}

/**
 * The bills of the given periods, in the order given, with one query for the
 * invoices and one for the purchases whatever the number of cards.
 * `stored` are invoices already loaded (all of the cards' invoices); the rest
 * are fetched.
 */
async function loadBills(
  client: Pick<Client, "invoice" | "transaction">,
  requests: { card: CardRow; period: BillingPeriod }[],
  stored?: InvoiceRow[],
): Promise<Bill[]> {
  if (requests.length === 0) return [];
  const cardIds = [...new Set(requests.map((r) => r.card.id))];

  const invoices =
    stored ??
    (await client.invoice.findMany({
      where: { creditCardId: { in: cardIds } },
    }));

  const transactions = await client.transaction.findMany({
    where: {
      creditCardId: { in: cardIds },
      date: {
        lte: new Date(
          Math.max(...requests.map((r) => r.period.windowEnd.getTime())),
        ),
      },
      ...BILLABLE,
    },
    select: { creditCardId: true, amount: true, date: true },
  });

  return requests.map(({ card, period }) =>
    ledgerBill(
      card,
      period,
      transactions.filter((t) => t.creditCardId === card.id),
      invoices.filter((i) => i.creditCardId === card.id),
    ),
  );
}

const CARD_SELECT = {
  id: true,
  name: true,
  currency: true,
  billGenerationDate: true,
  paymentDate: true,
} as const;

/** The user's card, or NotFoundError. */
async function ownCard(
  client: Pick<Client, "credit_card">,
  userId: string,
  id: string,
) {
  const card = await client.credit_card.findFirst({
    where: { id, userId },
    select: CARD_SELECT,
  });
  if (!card) throw new NotFoundError("Credit card not found");
  return card;
}

/** A required non-empty string id, or ValidationError. */
function requireId(value: unknown, name: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new ValidationError(`${name} is required`);
  }
  return value;
}

/**
 * A billing period end: "YYYY-MM-DD", or the ISO timestamp of a UTC-midnight
 * day (what the API returns in billEndDate). Returned as that UTC day.
 */
function parsePeriodEnd(raw: unknown): Date {
  const match =
    typeof raw === "string"
      ? /^(\d{4})-(\d{2})-(\d{2})(T00:00:00(\.0+)?Z)?$/.exec(raw)
      : null;
  if (!match) {
    throw new ValidationError(
      "periodEnd must be a date like 2026-12-31 (the billEndDate of the bill)",
    );
  }
  const [, y, m, d] = match;
  const date = utc(+y, +m - 1, +d);
  if (
    date.getUTCFullYear() !== +y ||
    date.getUTCMonth() !== +m - 1 ||
    date.getUTCDate() !== +d
  ) {
    throw new ValidationError("periodEnd is not a real date");
  }
  return date;
}

// ─── Reading ──────────────────────────────────────────────────────────────────

/**
 * The bills of the user's cards (or of one card), newest first: every stored
 * invoice, plus the bill that is open now when nothing has been paid on it.
 * The open bill is the current period's, or the next one's once the current
 * one is paid.
 */
export async function listInvoices(
  userId: string,
  opts: { creditCardId?: unknown } = {},
  now: Date = new Date(),
): Promise<Bill[]> {
  let cardId: string | undefined;
  if (opts.creditCardId !== undefined && opts.creditCardId !== null) {
    cardId = requireId(opts.creditCardId, "creditCardId");
  }

  const cards = await db.credit_card.findMany({
    where: { userId, ...(cardId ? { id: cardId } : {}) },
    select: CARD_SELECT,
  });
  if (cardId && cards.length === 0) {
    throw new NotFoundError("Credit card not found");
  }
  if (cards.length === 0) return [];

  const storedAll = await db.invoice.findMany({
    where: { creditCardId: { in: cards.map((c) => c.id) } },
  });

  const today = utcToday(now);
  const requests: { card: CardRow; period: BillingPeriod }[] = [];
  const openAt: number[] = []; // index of each card's [current, next] pair
  for (const card of cards) {
    for (const inv of storedAll.filter((i) => i.creditCardId === card.id)) {
      requests.push({ card, period: periodOfStored(card, inv) });
    }
    const current = getBillingPeriod(card, today);
    openAt.push(requests.length);
    requests.push({ card, period: current });
    requests.push({ card, period: shiftBillingPeriod(card, current, 1) });
  }

  const all = await loadBills(db, requests, storedAll);
  // The open bill is the current period's, or the next one's once the current
  // one is paid (the ledger's flag, as everywhere else)
  const picked = new Map<string, Bill>();
  const add = (b: Bill) =>
    picked.set(key(b.creditCardId, b.billStartDate, b.billEndDate), b);
  const skip = new Set<number>();
  openAt.forEach((at) => {
    const [current, next] = [all[at], all[at + 1]];
    skip.add(at);
    skip.add(at + 1);
    add(current.isPaid ? next : current);
  });
  all.forEach((b, i) => {
    if (!skip.has(i)) add(b); // stored invoices
  });
  // A stored invoice that is also the open bill was added once above
  const bills = [...picked.values()];
  return bills.sort(
    (a, b) =>
      b.billStartDate.getTime() - a.billStartDate.getTime() ||
      a.creditCard.name.localeCompare(b.creditCard.name),
  );
}

/** The bill of one period of one of the user's cards. */
async function billOfPeriod(
  client: Client,
  card: CardRow,
  period: BillingPeriod,
) {
  const [bill] = await loadBills(client, [{ card, period }]);
  return bill;
}

/**
 * What the card page shows: the bill of a month (with `month` and `year`, as
 * navigated to) or the open bill (without), its purchases and its stored
 * invoice with the account it was paid from.
 */
export async function getCardBill(
  userId: string,
  cardId: string,
  nav: { month?: number; year?: number } = {},
  now: Date = new Date(),
) {
  const card = await db.credit_card.findFirst({
    where: { id: cardId, userId },
  });
  if (!card) throw new NotFoundError("Credit card not found");

  let period: BillingPeriod;
  if (nav.month !== undefined && nav.year !== undefined) {
    period = getBillingPeriodForMonth(card, nav.year, nav.month);
  } else {
    const current = getBillingPeriod(card, utcToday(now));
    const [cur] = await loadBills(db, [{ card, period: current }]);
    period = cur.isPaid ? shiftBillingPeriod(card, current, 1) : current;
  }

  const [bill, transactions, invoice] = await Promise.all([
    billOfPeriod(db, card, period),
    db.transaction.findMany({
      where: {
        creditCardId: card.id,
        date: { gt: period.windowStart, lte: period.windowEnd },
        ...BILLABLE,
      },
      orderBy: { date: "desc" },
    }),
    db.invoice.findUnique({
      where: {
        creditCardId_billStartDate_billEndDate: {
          creditCardId: card.id,
          billStartDate: period.billStartDate,
          billEndDate: period.billEndDate,
        },
      },
      include: { paidFromBankAccount: true },
    }),
  ]);

  return { card, bill, transactions, invoice: liveInvoice(invoice, bill) };
}

/** A stored invoice with the figures that are derived live taken from the bill. */
function liveInvoice<T extends InvoiceRow>(
  invoice: T | null,
  bill: Bill,
): T | null {
  if (!invoice) return null;
  return {
    ...invoice,
    totalAmount: bill.totalAmount,
    previousBalanceOwed: bill.previousBalanceOwed,
    creditFromPreviousMonth: bill.creditFromPreviousMonth,
    paidAmount: bill.paidAmount,
    isPaid: bill.isPaid,
  };
}

/** One stored invoice with its purchases and the account it was paid from. */
export async function getInvoiceDetail(userId: string, invoiceId: string) {
  const invoice = await db.invoice.findFirst({
    where: { id: invoiceId, creditCard: { userId } },
    include: { creditCard: true, paidFromBankAccount: true },
  });
  if (!invoice) throw new NotFoundError("Invoice not found");

  const period = periodOfStored(invoice.creditCard, invoice);
  const [bill, transactions] = await Promise.all([
    billOfPeriod(db, invoice.creditCard, period),
    db.transaction.findMany({
      where: {
        creditCardId: invoice.creditCardId,
        date: { gt: period.windowStart, lte: period.windowEnd },
        ...BILLABLE,
      },
      orderBy: { date: "desc" },
    }),
  ]);
  return {
    invoice: liveInvoice(invoice, bill) as typeof invoice,
    bill,
    transactions,
  };
}

/** One stored invoice as a bill (for the v1 detail route). */
export async function getInvoice(userId: string, invoiceId: string) {
  return (await getInvoiceDetail(userId, invoiceId)).bill;
}

/**
 * Every card's current bill and its open bill (the same bill, or the next
 * period's once the current one is paid): what the dashboard and the
 * notifications show.
 */
export async function getCurrentBills(userId: string, now: Date = new Date()) {
  const cards = await db.credit_card.findMany({
    where: { userId },
    select: CARD_SELECT,
  });
  const today = utcToday(now);
  const requests: { card: CardRow; period: BillingPeriod }[] = [];
  for (const card of cards) {
    const current = getBillingPeriod(card, today);
    requests.push({ card, period: current });
    requests.push({ card, period: shiftBillingPeriod(card, current, 1) });
  }
  const bills = await loadBills(db, requests);
  return cards.map((card, i) => {
    const current = bills[i * 2];
    const next = bills[i * 2 + 1];
    return { card, current, open: current.isPaid ? next : current };
  });
}

// ─── Paying ───────────────────────────────────────────────────────────────────

export type PayResult = {
  /** What this payment moved. */
  amount: number;
  /** The bill after the payment. */
  bill: Bill;
};

/** Where `payBill` and `changePaymentAccount` meet: the user's lock is held. */
async function payBill(
  tx: Prisma.TransactionClient,
  userId: string,
  p: {
    creditCardId: string;
    periodEnd: Date;
    bankAccountId: string;
    amount?: number;
  },
  now: Date,
): Promise<PayResult> {
  const card = await ownCard(tx, userId, p.creditCardId);
  const account = await tx.bank_account.findFirst({
    where: { id: p.bankAccountId, userId },
  });
  if (!account) throw new NotFoundError("Bank account not found");
  if (account.currency !== card.currency) {
    throw new ValidationError(
      `This card is in ${card.currency} but the account is in ${account.currency}. Pay from an account in the card's currency.`,
    );
  }

  const period = getBillingPeriodByEnd(card, p.periodEnd);
  if (!period) {
    throw new ValidationError(
      "periodEnd is not the end of a billing period of this card",
    );
  }

  const bill = await billOfPeriod(tx, card, period);
  if (bill.isPaid) throw new ValidationError("This bill is already paid");
  if (bill.remainingAmount <= 0) {
    throw new ValidationError("There is nothing to pay on this bill");
  }

  let amount = p.amount ?? bill.remainingAmount;
  if (amount > bill.remainingAmount + CENT) {
    throw new ValidationError(
      `The amount is more than what is still owed on this bill (${bill.remainingAmount})`,
    );
  }
  if (Math.abs(amount - bill.remainingAmount) < CENT) {
    amount = bill.remainingAmount;
  }
  if (account.currentBalance - amount < -CENT) {
    throw new ValidationError(
      `Insufficient funds. Available: ${account.currentBalance}, Requested: ${amount}`,
    );
  }

  const paidAmount = round2(bill.paidAmount + amount);
  const isFullyPaid = round2(bill.remainingAmount - amount) <= 0;

  await tx.bank_account.update({
    where: { id: account.id },
    data: { currentBalance: { decrement: amount } },
  });
  await tx.credit_card.update({
    where: { id: card.id },
    data: { availableBalance: { increment: amount } },
  });

  const data = {
    totalAmount: bill.totalAmount,
    // informational only: the carried balance is always recomputed live
    previousBalanceOwed: bill.previousBalanceOwed,
    paidAmount,
    isPaid: isFullyPaid,
    paidAt: isFullyPaid ? now : bill.paidAt,
    paidFromBankAccountId: account.id,
  };
  const invoice = bill.id
    ? await tx.invoice.update({ where: { id: bill.id }, data })
    : await tx.invoice.create({
        data: {
          ...data,
          creditCardId: card.id,
          billStartDate: period.billStartDate,
          billEndDate: period.billEndDate,
          paymentDueDate: period.paymentDueDate,
        },
      });

  await tx.transaction.create({
    data: {
      name: `Bill payment: ${card.name}`,
      amount,
      date: utcToday(now),
      category: TRANSFER_CATEGORY,
      type: "transfer",
      installments: 1,
      bankAccountId: account.id,
      paidInvoiceId: invoice.id,
      isBillPayment: true,
    },
  });

  return { amount, bill: await billOfPeriod(tx, card, period) };
}

/**
 * Pays (part of) the bill of the card's period that ends on `periodEnd` from a
 * bank account. The server works out the total and what is still owed;
 * `amount` defaults to all of it and can't be more. Throws ValidationError for
 * a bad body, NotFoundError for a card or account that isn't the user's.
 */
export async function payInvoice(
  userId: string,
  input: unknown,
  now: Date = new Date(),
): Promise<PayResult> {
  const body = asRecord(input);
  const creditCardId = requireId(body.creditCardId, "creditCardId");
  const bankAccountId = requireId(body.bankAccountId, "bankAccountId");
  const periodEnd = parsePeriodEnd(body.periodEnd);
  let amount: number | undefined;
  if (body.amount !== undefined && body.amount !== null) {
    amount = round2(parseAmount(body.amount));
    if (amount <= 0) {
      throw new ValidationError("amount must be greater than 0");
    }
  }

  return withUserPlanLock(userId, ({ tx }) =>
    payBill(
      tx,
      userId,
      { creditCardId, periodEnd, bankAccountId, amount },
      now,
    ),
  );
}

// ─── Undoing ──────────────────────────────────────────────────────────────────

/** The invoice of the user's, with its card, read on the locked transaction. */
async function lockedInvoice(
  tx: Prisma.TransactionClient,
  userId: string,
  invoiceId: unknown,
) {
  const id = requireId(invoiceId, "Invoice ID");
  const invoice = await tx.invoice.findFirst({
    where: { id, creditCard: { userId } },
    include: { creditCard: { select: CARD_SELECT } },
  });
  if (!invoice) throw new NotFoundError("Invoice not found");
  return invoice;
}

/**
 * Gives back every payment on an invoice: each account gets what it paid and
 * the payment rows go; the card's available balance drops by the amount paid.
 * Leaves the invoice row itself as it is. Returns the amount reversed.
 */
async function reversePayments(
  tx: Prisma.TransactionClient,
  userId: string,
  inv: InvoiceRow,
): Promise<number> {
  const paid = amountPaidOn(inv);
  if (paid <= 0) return 0;

  const rows = await tx.transaction.findMany({
    where: { paidInvoiceId: inv.id },
  });
  let refunded = 0;
  for (const row of rows) {
    if (!row.bankAccountId) continue;
    await tx.bank_account.update({
      where: { id: row.bankAccountId },
      data: { currentBalance: { increment: row.amount } },
    });
    refunded += row.amount;
  }
  await tx.transaction.deleteMany({ where: { paidInvoiceId: inv.id } });

  // Payments made before the rows existed: back to the account that paid
  const rest = round2(paid - refunded);
  if (rest > 0 && inv.paidFromBankAccountId) {
    const account = await tx.bank_account.findFirst({
      where: { id: inv.paidFromBankAccountId, userId },
      select: { id: true },
    });
    if (account) {
      await tx.bank_account.update({
        where: { id: account.id },
        data: { currentBalance: { increment: rest } },
      });
    }
  }

  await tx.credit_card.update({
    where: { id: inv.creditCardId },
    data: { availableBalance: { decrement: paid } },
  });

  return paid;
}

/**
 * Undoes every payment on an invoice, whole or partial: each account is
 * refunded what it paid, the payment rows are removed and the card's available
 * balance goes back down. The invoice becomes unpaid with nothing paid.
 */
export async function unpayInvoice(userId: string, invoiceId: unknown) {
  await withUserPlanLock(userId, async ({ tx }) => {
    const invoice = await lockedInvoice(tx, userId, invoiceId);
    if (amountPaidOn(invoice) <= 0) {
      throw new ValidationError("This bill has no payment to undo");
    }
    await reversePayments(tx, userId, invoice);
    await tx.invoice.update({
      where: { id: invoice.id },
      data: {
        isPaid: false,
        paidAmount: 0,
        paidAt: null,
        paidFromBankAccountId: null,
      },
    });
  });
}

/** Deletes an invoice, first undoing any payment on it as unpayInvoice does. */
export async function deleteInvoice(userId: string, invoiceId: unknown) {
  await withUserPlanLock(userId, async ({ tx }) => {
    const invoice = await lockedInvoice(tx, userId, invoiceId);
    await reversePayments(tx, userId, invoice);
    await tx.invoice.delete({ where: { id: invoice.id } });
  });
}

/**
 * Changes the account an invoice is paid from. With `null` the payments are
 * undone (as unpayInvoice). With an account: payments already made move to it,
 * or, if there are none, the whole bill is paid from it.
 */
export async function changePaymentAccount(
  userId: string,
  invoiceId: unknown,
  newBankAccountId: string | null,
  now: Date = new Date(),
) {
  if (newBankAccountId === null) return unpayInvoice(userId, invoiceId);
  const accountId = requireId(newBankAccountId, "Bank account ID");

  await withUserPlanLock(userId, async ({ tx }) => {
    const invoice = await lockedInvoice(tx, userId, invoiceId);
    const account = await tx.bank_account.findFirst({
      where: { id: accountId, userId },
    });
    if (!account) throw new NotFoundError("Bank account not found");

    const paid = amountPaidOn(invoice);
    if (paid <= 0) {
      await payBill(
        tx,
        userId,
        {
          creditCardId: invoice.creditCardId,
          periodEnd: invoice.billEndDate,
          bankAccountId: account.id,
        },
        now,
      );
      return;
    }
    if (account.currency !== invoice.creditCard.currency) {
      throw new ValidationError("Pay from an account in the card's currency.");
    }

    // Refund the old accounts, charge the new one the same total, and move
    // the rows; the card is untouched
    const rows = await tx.transaction.findMany({
      where: { paidInvoiceId: invoice.id },
    });
    let refunded = 0;
    for (const row of rows) {
      if (!row.bankAccountId) continue;
      await tx.bank_account.update({
        where: { id: row.bankAccountId },
        data: { currentBalance: { increment: row.amount } },
      });
      refunded += row.amount;
    }
    const rest = round2(paid - refunded);
    if (rest > 0 && invoice.paidFromBankAccountId) {
      await tx.bank_account.updateMany({
        where: { id: invoice.paidFromBankAccountId, userId },
        data: { currentBalance: { increment: rest } },
      });
    }
    const fresh = await tx.bank_account.findFirst({
      where: { id: account.id, userId },
    });
    if (!fresh || fresh.currentBalance - paid < -CENT) {
      throw new ValidationError(
        "Insufficient balance in the selected bank account",
      );
    }
    await tx.bank_account.update({
      where: { id: account.id },
      data: { currentBalance: { decrement: paid } },
    });
    await tx.transaction.updateMany({
      where: { paidInvoiceId: invoice.id },
      data: { bankAccountId: account.id },
    });
    await tx.invoice.update({
      where: { id: invoice.id },
      data: { paidFromBankAccountId: account.id },
    });
  });
}
