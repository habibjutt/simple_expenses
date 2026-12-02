import { getApiUser, api } from "@/lib/api-auth";
import { toApiResponse, ValidationError } from "@/lib/services/errors";
import { asRecord, setRecurringActive } from "@/lib/services/transactions";

// PATCH /api/v1/transactions/:id/recurring  { active: boolean }
// Pauses or resumes a recurring transaction. Returns the updated row.
export async function PATCH(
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
    const { active } = asRecord(body);
    if (typeof active !== "boolean") {
      throw new ValidationError("active must be true or false");
    }
    return api.ok(await setRecurringActive(user.id, id, active));
  } catch (error) {
    return toApiResponse(error);
  }
}
