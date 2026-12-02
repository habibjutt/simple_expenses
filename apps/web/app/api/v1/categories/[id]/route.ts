import { getApiUser, api } from "@/lib/api-auth";
import {
  categoryErrorResponse,
  deleteCategory,
  getCategoryUsage,
  updateCategory,
} from "@/lib/services/category-crud";

// GET /api/v1/categories/:id
// The category plus how many transactions and spending limits use its name,
// for a "this will affect N transactions" warning before a delete.
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const { id } = await params;
  try {
    const { category, transactions, spendingLimits } = await getCategoryUsage(
      user.id,
      id,
    );
    return api.ok({
      ...category,
      transactionCount: transactions,
      spendingLimitCount: spendingLimits,
    });
  } catch (error) {
    return categoryErrorResponse(error);
  }
}

// PUT /api/v1/categories/:id
// Renaming also renames the category on the user's transactions and spending limits.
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
    return api.ok(await updateCategory(user.id, id, body));
  } catch (error) {
    return categoryErrorResponse(error);
  }
}

// DELETE /api/v1/categories/:id
// Transactions keep the category's name. "Transfer" can't be deleted.
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const { id } = await params;
  try {
    await deleteCategory(user.id, id);
    return api.noContent();
  } catch (error) {
    return categoryErrorResponse(error);
  }
}
