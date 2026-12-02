import { getApiUser, api } from "@/lib/api-auth";
import { toApiResponse } from "@/lib/services/errors";
import { createGoal, listGoals } from "@/lib/services/goals";

// GET /api/v1/goals
export async function GET(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  return api.ok(await listGoals(user.id));
}

// POST /api/v1/goals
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
    return api.created(await createGoal(user.id, body));
  } catch (error) {
    return toApiResponse(error);
  }
}
