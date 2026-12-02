import { getApiUser, api } from "@/lib/api-auth";
import { deleteInvoice, getInvoice } from "@/lib/services/invoices";
import { toApiResponse } from "@/lib/services/errors";

// GET /api/v1/invoices/:id
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const { id } = await params;
  try {
    return api.ok(await getInvoice(user.id, id));
  } catch (error) {
    return toApiResponse(error);
  }
}

// DELETE /api/v1/invoices/:id
// Undoes any payment on it (refunding the accounts), then deletes it.
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const { id } = await params;
  try {
    await deleteInvoice(user.id, id);
    return api.noContent();
  } catch (error) {
    return toApiResponse(error);
  }
}
