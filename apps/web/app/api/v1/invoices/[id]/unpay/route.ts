import { getApiUser, api } from "@/lib/api-auth";
import { unpayInvoice } from "@/lib/services/invoices";
import { toApiResponse } from "@/lib/services/errors";

// POST /api/v1/invoices/:id/unpay
// Undoes every payment on the invoice, whole or partial, refunding the accounts.
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const { id } = await params;
  try {
    await unpayInvoice(user.id, id);
    return api.ok({ success: true });
  } catch (error) {
    return toApiResponse(error);
  }
}
