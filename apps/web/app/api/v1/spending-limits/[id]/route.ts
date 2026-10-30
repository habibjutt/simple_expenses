import { getApiUser, api } from "@/lib/api-auth";
import { toApiResponse } from "@/lib/services/errors";
import { deleteSpendingLimit } from "@/lib/services/spending-limits";

// DELETE /api/v1/spending-limits/:id
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const { id } = await params;
  try {
    await deleteSpendingLimit(user.id, id);
    return api.noContent();
  } catch (error) {
    return toApiResponse(error);
  }
}
