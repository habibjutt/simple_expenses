import { getApiUser, api } from "@/lib/api-auth";
import {
  categoryErrorResponse,
  createCategory,
  listCategories,
} from "@/lib/services/category-crud";
import { toApiResponse } from "@/lib/services/errors";

const VALID_TYPES = ["expense", "income", "both"] as const;

// GET /api/v1/categories?type=expense|income|both
export async function GET(request: Request) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const { searchParams } = new URL(request.url);
  try {
    const categories = await listCategories(user.id, searchParams.get("type"));
    // Coerce any invalid type values to "expense" so the response matches the schema
    return api.ok(
      categories.map((c) => ({
        ...c,
        type: VALID_TYPES.includes(c.type as (typeof VALID_TYPES)[number])
          ? c.type
          : "expense",
      })),
    );
  } catch (error) {
    return toApiResponse(error);
  }
}

// POST /api/v1/categories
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
    return api.created(await createCategory(user.id, body));
  } catch (error) {
    return categoryErrorResponse(error);
  }
}
