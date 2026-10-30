"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  dismissAllNotifications as dismissAll,
  dismissNotification as dismiss,
  getUpcomingBills as getBills,
  type UpcomingBill,
} from "@/lib/services/notifications";
import { toActionError } from "@/lib/services/errors";

export type { UpcomingBill } from "@/lib/services/notifications";

export async function getUpcomingBills(): Promise<UpcomingBill[]> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return [];
  return getBills(session.user.id);
}

/** Mark a single bill notification as read (dismissed). */
export async function dismissNotification(notificationKey: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return;
  try {
    await dismiss(session.user.id, notificationKey);
  } catch (error) {
    return toActionError(error);
  }
}

/** Mark all current bill notifications as read at once. */
export async function dismissAllNotifications(notificationKeys: string[]) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id || notificationKeys.length === 0) return;
  try {
    await dismissAll(session.user.id, notificationKeys);
  } catch (error) {
    return toActionError(error);
  }
}

export async function getInvoiceDetail(invoiceId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("Unauthorized");

  const invoice = await db.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      creditCard: true,
      paidFromBankAccount: true,
    },
  });

  if (!invoice || invoice.creditCard.userId !== session.user.id) {
    throw new Error("Invoice not found");
  }

  // Transactions for an invoice span from the month before billStartDate (exclusive)
  // up to and including billStartDate — the same window used everywhere else.
  const transactionWindowStart = new Date(invoice.billStartDate);
  transactionWindowStart.setMonth(transactionWindowStart.getMonth() - 1);

  const transactions = await db.transaction.findMany({
    where: {
      creditCardId: invoice.creditCardId,
      date: {
        gt: transactionWindowStart,
        lte: invoice.billStartDate,
      },
      OR: [{ installmentNumber: null }, { installmentNumber: { gt: 0 } }],
    },
    orderBy: { date: "desc" },
  });

  return { invoice, transactions };
}
