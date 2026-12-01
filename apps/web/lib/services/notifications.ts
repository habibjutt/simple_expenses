/**
 * lib/services/notifications.ts
 *
 * The bill notifications: which credit card bills fall due soon, and marking
 * them as read. The server actions (app/api/notification-action.ts) and the v1
 * routes (app/api/v1/notifications) both call these, so web and mobile show the
 * same bills. Failures are thrown as the ServiceErrors in ./errors.
 *
 * Dates: a card's bill dates and a transaction's date are UTC-midnight
 * calendar days, so every window here is built with Date.UTC and "today" is the
 * server's current UTC calendar day.
 */

import { db } from "@/lib/db";
import { toUTCISODate } from "@simple-expenses/utils";
import { getCurrentBills } from "./invoices";
import { NotFoundError, ValidationError } from "./errors";

/** Bills due from today up to this many days ahead are shown. */
export const BILL_NOTIFICATION_WINDOW_DAYS = 14;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type UpcomingBill = {
  cardId: string;
  cardName: string;
  invoiceId: string | null;
  /** UTC midnight of the due day. */
  paymentDueDate: Date;
  totalAmount: number;
  daysUntilDue: number;
  isPaid: boolean;
  currency: string;
  /** Stable key used to dismiss this notification: "bill:{cardId}:{YYYY-MM-DD}" */
  notificationKey: string;
};

/** Builds the stable key for a bill notification. Tied to the payment due date
 *  so it naturally resets next billing cycle. */
function buildNotificationKey(cardId: string, paymentDueDate: Date): string {
  return `bill:${cardId}:${toUTCISODate(paymentDueDate)}`;
}

/** The card id inside a notification key; throws ValidationError if it isn't one. */
function cardIdOfKey(key: unknown): string {
  const match =
    typeof key === "string"
      ? /^bill:([^:]+):(\d{4})-(\d{2})-(\d{2})$/.exec(key)
      : null;
  if (!match) throw new ValidationError("Invalid notification id");
  const [, cardId, y, m, d] = match;
  const date = new Date(Date.UTC(+y, +m - 1, +d));
  if (toUTCISODate(date) !== `${y}-${m}-${d}`) {
    throw new ValidationError("Invalid notification id");
  }
  return cardId;
}

/** Throws unless every key is well formed and names one of the user's cards. */
async function assertOwnKeys(userId: string, keys: unknown[]) {
  const cardIds = [...new Set(keys.map(cardIdOfKey))];
  if (cardIds.length === 0) return;
  const owned = await db.credit_card.count({
    where: { userId, id: { in: cardIds } },
  });
  if (owned !== cardIds.length)
    throw new NotFoundError("Notification not found");
}

/** The user's unpaid, not dismissed bills due within the next 14 days, soonest first. */
export async function getUpcomingBills(
  userId: string,
): Promise<UpcomingBill[]> {
  const now = new Date();
  const today = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const in14Days = new Date(
    today.getTime() + BILL_NOTIFICATION_WINDOW_DAYS * MS_PER_DAY,
  );

  // Load dismissed keys for this user in one query
  const dismissed = await db.dismissed_notification.findMany({
    where: { userId },
    select: { refKey: true },
  });
  const dismissedSet = new Set(dismissed.map((d) => d.refKey));

  const bills: UpcomingBill[] = [];

  // The bill of each card's current period, by the same rule as the card page
  for (const { card, current } of await getCurrentBills(userId, now)) {
    const { paymentDueDate } = current;

    // Only show if due within 14 days (a bill due today is included)
    if (paymentDueDate < today || paymentDueDate > in14Days) continue;

    const notificationKey = buildNotificationKey(card.id, paymentDueDate);

    // Skip if the user already dismissed this notification
    if (dismissedSet.has(notificationKey)) continue;

    // The same rule and amount as the dashboard and the Pay button
    if (current.isPaid || current.remainingAmount <= 0) continue;

    const daysUntilDue = Math.round(
      (paymentDueDate.getTime() - today.getTime()) / MS_PER_DAY,
    );

    bills.push({
      cardId: card.id,
      cardName: card.name,
      invoiceId: current.id,
      paymentDueDate,
      totalAmount: current.remainingAmount,
      daysUntilDue,
      isPaid: current.isPaid,
      currency: card.currency,
      notificationKey,
    });
  }

  return bills.sort((a, b) => a.daysUntilDue - b.daysUntilDue);
}

/**
 * Marks one bill notification as read. Throws ValidationError for a key that
 * isn't a bill notification's, NotFoundError if its card isn't the user's.
 */
export async function dismissNotification(
  userId: string,
  notificationKey: unknown,
) {
  await assertOwnKeys(userId, [notificationKey]);
  const refKey = notificationKey as string;

  await db.dismissed_notification.upsert({
    where: { userId_refKey: { userId, refKey } },
    create: { userId, refKey },
    update: {}, // already dismissed — no-op
  });
}

/**
 * Marks bill notifications as read: the given keys, or with none given, every
 * bill that is showing right now.
 */
export async function dismissAllNotifications(
  userId: string,
  notificationKeys?: unknown[],
) {
  const keys =
    notificationKeys ??
    (await getUpcomingBills(userId)).map((b) => b.notificationKey);
  if (keys.length === 0) return;
  await assertOwnKeys(userId, keys);

  await db.dismissed_notification.createMany({
    data: (keys as string[]).map((refKey) => ({ userId, refKey })),
    skipDuplicates: true,
  });
}
