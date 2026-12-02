"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import * as invoiceService from "@/lib/services/invoices";
import {
  dismissAllNotifications as dismissAll,
  dismissNotification as dismiss,
  getUpcomingBills as getBills,
  type UpcomingBill,
} from "@/lib/services/notifications";
import { ServiceError, toActionError } from "@/lib/services/errors";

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

  try {
    const { invoice, bill, transactions } =
      await invoiceService.getInvoiceDetail(session.user.id, invoiceId);
    return {
      invoice,
      transactions,
      totalAmount: bill.totalAmount,
      remainingAmount: bill.remainingAmount,
    };
  } catch (error) {
    if (error instanceof ServiceError) throw new Error(error.message);
    throw error;
  }
}
