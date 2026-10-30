import { getApiUser, api } from "@/lib/api-auth";
import { toApiResponse } from "@/lib/services/errors";
import {
  listSpendingLimits,
  upsertSpendingLimit,
} from "@/lib/services/spending-limits";

// GET /api/v1/spending-limits?month=3&year=2026
export async function GET(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const { searchParams } = new URL(request.url);
  try {
    return api.ok(
      await listSpendingLimits(
        user.id,
        searchParams.get("month"),
        searchParams.get("year"),
      ),
    );
  } catch (error) {
    return toApiResponse(error);
  }
}

// POST /api/v1/spending-limits  (upsert by category, month and year)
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
    return api.ok(await upsertSpendingLimit(user.id, body));
  } catch (error) {
    return toApiResponse(error);
  }
}
