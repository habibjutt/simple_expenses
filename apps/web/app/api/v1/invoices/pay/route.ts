import { getApiUser, api } from "@/lib/api-auth";
import { payInvoice } from "@/lib/services/invoices";
import { toApiResponse } from "@/lib/services/errors";

// POST /api/v1/invoices/pay  { creditCardId, periodEnd, bankAccountId, amount? }
// Pays (part of) a bill. The server works out the total; amount defaults to
// what is still owed and can't be more.
export async function POST(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return api.badRequest("Invalid JSON body");
  }

  try {
    const { amount, bill } = await payInvoice(user.id, body);
    return api.ok({ success: true, amount, invoice: bill });
  } catch (error) {
    return toApiResponse(error);
  }
}
