import { getApiUser, api } from "@/lib/api-auth";
import { toApiResponse } from "@/lib/services/errors";
import { contributeToGoal } from "@/lib/services/goals";

// POST /api/v1/goals/:id/contribute
export async function POST(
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
    return api.ok(await contributeToGoal(user.id, id, body));
  } catch (error) {
    return toApiResponse(error);
  }
}
