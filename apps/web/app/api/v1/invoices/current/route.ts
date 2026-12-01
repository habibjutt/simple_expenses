import { getApiUser, api } from "@/lib/api-auth";
import { getCurrentBills } from "@/lib/services/invoices";

// GET /api/v1/invoices/current
// The bill open on each card now (the current period's, or the next one's
// once that is paid), soonest due first.
export async function GET(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const bills = (await getCurrentBills(user.id)).map((b) => b.open);
  bills.sort((a, b) => a.paymentDueDate.getTime() - b.paymentDueDate.getTime());
  return api.ok(bills);
}
