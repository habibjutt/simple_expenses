import { getApiUser, api } from "@/lib/api-auth";
import { db } from "@/lib/db";
import {
  deleteCreditCard,
  updateCreditCard,
} from "@/lib/services/credit-cards";
import { toApiResponse } from "@/lib/services/errors";

// GET /api/v1/credit-cards/:id
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const { id } = await params;

  const card = await db.credit_card.findFirst({
    where: { id, userId: user.id },
    include: {
      transactions: {
        where: {
          OR: [{ installmentNumber: null }, { installmentNumber: { gt: 0 } }],
        },
        orderBy: { date: "desc" },
        take: 50,
      },
    },
  });

  if (!card) return api.notFound("Credit card not found");

  return api.ok(card);
}

// PUT /api/v1/credit-cards/:id
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const { id } = await params;

  // An unreadable body is reported by the service, once it knows the card exists
  const body = await request.json().catch(() => undefined);

  try {
    return api.ok(await updateCreditCard(user.id, id, body));
  } catch (error) {
    return toApiResponse(error);
  }
}

// DELETE /api/v1/credit-cards/:id
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser(request);
  if (!user) return api.unauthorized();

  const { id } = await params;

  try {
    await deleteCreditCard(user.id, id);
    return api.noContent();
  } catch (error) {
    return toApiResponse(error);
  }
}
