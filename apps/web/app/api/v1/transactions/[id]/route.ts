import { getApiUser, api } from "@/lib/api-auth";
import { toApiResponse } from "@/lib/services/errors";
import {
  deleteTransaction,
  updateTransaction,
} from "@/lib/services/transactions";

// PUT /api/v1/transactions/:id
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const { id } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return api.badRequest("Invalid JSON body");
  }

  try {
    return api.ok(await updateTransaction(user.id, id, body));
  } catch (error) {
    return toApiResponse(error);
  }
}

// DELETE /api/v1/transactions/:id
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const { id } = await params;

  try {
    await deleteTransaction(user.id, id);
    return api.noContent();
  } catch (error) {
    return toApiResponse(error);
  }
}
