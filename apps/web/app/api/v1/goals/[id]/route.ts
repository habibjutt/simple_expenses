import { getApiUser, api } from "@/lib/api-auth";
import { toApiResponse } from "@/lib/services/errors";
import { deleteGoal, getGoal, updateGoal } from "@/lib/services/goals";

// GET /api/v1/goals/:id
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const { id } = await params;
  try {
    return api.ok(await getGoal(user.id, id));
  } catch (error) {
    return toApiResponse(error);
  }
}

// PUT /api/v1/goals/:id
// isCompleted in the body is ignored: it follows from the two amounts.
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
    return api.ok(await updateGoal(user.id, id, body));
  } catch (error) {
    return toApiResponse(error);
  }
}

// DELETE /api/v1/goals/:id
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const { id } = await params;
  try {
    await deleteGoal(user.id, id);
    return api.noContent();
  } catch (error) {
    return toApiResponse(error);
  }
}
