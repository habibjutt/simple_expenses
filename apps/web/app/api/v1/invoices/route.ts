import { getApiUser, api } from "@/lib/api-auth";
import { listInvoices } from "@/lib/services/invoices";
import { toApiResponse } from "@/lib/services/errors";

// GET /api/v1/invoices?creditCardId=
// The user's bills (stored invoices plus the one open now), newest first.
export async function GET(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const { searchParams } = new URL(request.url);
  try {
    const bills = await listInvoices(user.id, {
      creditCardId: searchParams.get("creditCardId") ?? undefined,
    });
    return api.ok(bills);
  } catch (error) {
    return toApiResponse(error);
  }
}
