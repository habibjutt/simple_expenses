import { getApiUser, api } from "@/lib/api-auth";
import { getUpcomingBills } from "@/lib/services/notifications";

// GET /api/v1/notifications/bills
// The same bills the web bell shows: unpaid, not dismissed, due today up to 14
// days ahead. paymentDueDate is the UTC-midnight calendar day; invoiceId is
// null while the bill has no invoice row yet (its amount comes from the
// transactions in the billing window).
export async function GET(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const bills = await getUpcomingBills(user.id);

  return api.ok({
    count: bills.length,
    bills: bills.map((b) => ({
      invoiceId: b.invoiceId,
      creditCardId: b.cardId,
      creditCardName: b.cardName,
      totalAmount: b.totalAmount,
      paymentDueDate: b.paymentDueDate,
      daysUntilDue: b.daysUntilDue,
      isPaid: b.isPaid,
      currency: b.currency,
      notificationKey: b.notificationKey,
    })),
  });
}
